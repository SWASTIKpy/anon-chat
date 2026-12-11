import asyncio
import json
import os
import re
import time
import uuid
from collections import deque
from contextlib import asynccontextmanager
from typing import Literal

import redis.asyncio as redis
from dotenv import load_dotenv
from fastapi import FastAPI, HTTPException, Request, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

load_dotenv()

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")
CORS_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")
    if origin.strip()
]
for vercel_host in (
    os.getenv("VERCEL_URL"),
    os.getenv("VERCEL_BRANCH_URL"),
    os.getenv("VERCEL_PROJECT_PRODUCTION_URL"),
):
    if vercel_host:
        origin = f"https://{vercel_host.strip()}"
        if origin not in CORS_ORIGINS:
            CORS_ORIGINS.append(origin)
ROOM_TTL_SECONDS = int(os.getenv("ROOM_TTL_SECONDS", "3600"))
MATCH_RATE_LIMIT = int(os.getenv("MATCH_RATE_LIMIT", "12"))
MATCH_RATE_WINDOW_SECONDS = int(os.getenv("MATCH_RATE_WINDOW_SECONDS", "60"))
WS_CONN_RATE_LIMIT = int(os.getenv("WS_CONN_RATE_LIMIT", "20"))
WS_MSG_RATE_LIMIT = 8
WS_MSG_RATE_WINDOW_SECONDS = 5.0
WS_MAX_MESSAGE_CHARS = 2000

RATE_LIMIT_LUA = """
local key = KEYS[1]
local window = tonumber(ARGV[1])
local count = redis.call("INCR", key)
if count == 1 then
    redis.call("EXPIRE", key, window)
end
return count
"""


def get_client_ip(headers, client) -> str:
    forwarded = headers.get("x-forwarded-for")
    if forwarded:
        first_ip = forwarded.split(",")[0].strip()
        if first_ip:
            return first_ip
    real_ip = headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip()
    return client.host if client else "unknown"

# Lightweight Hindi + English abuse filter
BLOCKED_TERMS_PATTERN = re.compile(
    r"\b("
    r"i\s+love\s+you|horny|"
    r"fuck|fucker|fucking|shit|bitch|asshole|bastard|dick|cunt|whore|slut|retard|"
    r"madarchod|behenchod|bhenchod|chutiya|bhosdike|bsdk|randi|harami|kamina|gandu|laude|lode"
    r")\b",
    re.IGNORECASE,
)

GROUP_CAPACITIES: dict[str, int] = {
    "duo": 2,
    "trio": 3,
    "squad": 4,
    "open": 10,
}

# Atomic Redis Lua script for stateless matchmaking.
# KEYS[1]: waiting queue list key (e.g. waiting:duo:18-24)
# ARGV[1]: new_channel_id (UUIDv4)
# ARGV[2]: capacity
# ARGV[3]: age_group
# ARGV[4]: group_size
# ARGV[5]: normalized pipe-separated hobbies
# ARGV[6]: mbti
# ARGV[7]: ttl_seconds
MATCHMAKE_LUA = """
local queue_key = KEYS[1]
local new_id = ARGV[1]
local capacity = tonumber(ARGV[2])
local age_group = ARGV[3]
local group_size = ARGV[4]
local hobbies_delim = ARGV[5]
local mbti = ARGV[6]
local ttl = tonumber(ARGV[7])

local function split_hobbies(str)
    local set = {}
    if not str or str == "" then
        return set
    end
    for item in string.gmatch(str, "([^|]+)") do
        local trimmed = item:match("^%s*(.-)%s*$")
        if trimmed ~= "" then
            set[trimmed] = true
        end
    end
    return set
end

local my_hobbies = split_hobbies(hobbies_delim)
local candidates = redis.call("LRANGE", queue_key, 0, -1)

local best_id = nil
local best_score = -1

for _, cid in ipairs(candidates) do
    local room_key = "room:" .. cid
    local exists = redis.call("EXISTS", room_key)
    if exists == 0 then
        redis.call("LREM", queue_key, 0, cid)
    else
        local count = tonumber(redis.call("HGET", room_key, "count") or "0")
        local room_cap = tonumber(redis.call("HGET", room_key, "capacity") or "0")
        if count >= room_cap or room_cap == 0 then
            redis.call("LREM", queue_key, 0, cid)
        else
            local score = 0
            local room_mbti = redis.call("HGET", room_key, "mbti") or ""
            if mbti == "Any" or room_mbti == "Any" or mbti == room_mbti then
                score = score + 2
            end
            local room_hobbies = split_hobbies(redis.call("HGET", room_key, "hobbies") or "")
            for h, _ in pairs(my_hobbies) do
                if room_hobbies[h] then
                    score = score + 1
                end
            end
            if score > best_score then
                best_score = score
                best_id = cid
            end
        end
    end
end

if best_id then
    local room_key = "room:" .. best_id
    local new_count = redis.call("HINCRBY", room_key, "count", 1)
    local room_cap = tonumber(redis.call("HGET", room_key, "capacity") or tostring(capacity))
    redis.call("EXPIRE", room_key, ttl)
    if new_count >= room_cap then
        redis.call("LREM", queue_key, 0, best_id)
    end
    return best_id
end

local new_room_key = "room:" .. new_id
redis.call("HSET", new_room_key,
    "count", 1,
    "capacity", capacity,
    "age_group", age_group,
    "group_size", group_size,
    "hobbies", hobbies_delim,
    "mbti", mbti
)
redis.call("EXPIRE", new_room_key, ttl)
redis.call("RPUSH", queue_key, new_id)
redis.call("EXPIRE", queue_key, ttl)
return new_id
"""


# Atomic Redis Lua script for WebSocket disconnect / room leave.
# KEYS[1]: room:{channel_id}
# KEYS[2]: waiting:{group_size}:{age_group}
# ARGV[1]: channel_id
# ARGV[2]: ttl_seconds
# ARGV[3]: empty_grace_seconds
LEAVE_ROOM_LUA = """
local room_key = KEYS[1]
local queue_key = KEYS[2]
local cid = ARGV[1]
local ttl = tonumber(ARGV[2])
local grace_ttl = tonumber(ARGV[3])

if redis.call("EXISTS", room_key) == 0 then
    return 0
end

local new_count = redis.call("HINCRBY", room_key, "count", -1)
local cap = tonumber(redis.call("HGET", room_key, "capacity") or "0")

if new_count <= 0 then
    redis.call("HSET", room_key, "count", 0)
    redis.call("EXPIRE", room_key, grace_ttl)
    redis.call("LREM", queue_key, 0, cid)
    return 0
end

redis.call("EXPIRE", room_key, ttl)
if new_count < cap then
    redis.call("LREM", queue_key, 0, cid)
    redis.call("RPUSH", queue_key, cid)
    redis.call("EXPIRE", queue_key, ttl)
end
return new_count
"""


class MatchRequest(BaseModel):
    age_group: str = Field(..., min_length=1, max_length=32)
    group_size: Literal["duo", "trio", "squad", "open"]
    hobbies: list[str] = Field(default_factory=list)
    mbti: str = Field(..., min_length=1, max_length=16)


class MatchResponse(BaseModel):
    channel_id: str


@asynccontextmanager
async def lifespan(app: FastAPI):
    client = redis.from_url(REDIS_URL, decode_responses=True)
    app.state.redis = client
    app.state.matchmake_script = client.register_script(MATCHMAKE_LUA)
    app.state.leave_room_script = client.register_script(LEAVE_ROOM_LUA)
    app.state.rate_limit_script = client.register_script(RATE_LIMIT_LUA)
    try:
        yield
    finally:
        await client.aclose()


app = FastAPI(title="Anon Chat Stateless Relay", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
async def health() -> dict[str, str]:
    try:
        await app.state.redis.ping()
        return {"status": "ok"}
    except Exception as exc:
        raise HTTPException(status_code=503, detail=f"Redis unavailable: {exc}") from exc


@app.post("/api/match", response_model=MatchResponse)
async def matchmake(payload: MatchRequest, request: Request) -> MatchResponse:
    client_ip = get_client_ip(request.headers, request.client)
    rl_count = await request.app.state.rate_limit_script(
        keys=[f"rl:match:{client_ip}"],
        args=[str(MATCH_RATE_WINDOW_SECONDS)],
    )
    if int(rl_count) > MATCH_RATE_LIMIT:
        raise HTTPException(
            status_code=429,
            detail="Too many match requests. Wait a moment and try again.",
        )

    capacity = GROUP_CAPACITIES[payload.group_size]
    normalized_hobbies = "|".join(
        sorted({h.strip().lower() for h in payload.hobbies if h.strip()})
    )
    queue_key = f"waiting:{payload.group_size}:{payload.age_group.strip()}"
    new_channel_id = str(uuid.uuid4())

    channel_id = await app.state.matchmake_script(
        keys=[queue_key],
        args=[
            new_channel_id,
            str(capacity),
            payload.age_group.strip(),
            payload.group_size,
            normalized_hobbies,
            payload.mbti.strip(),
            str(ROOM_TTL_SECONDS),
        ],
    )
    if isinstance(channel_id, bytes):
        channel_id = channel_id.decode("utf-8")

    return MatchResponse(channel_id=channel_id)


@app.websocket("/ws/{channel_id}")
async def websocket_relay(websocket: WebSocket, channel_id: str) -> None:
    client_ip = get_client_ip(websocket.headers, websocket.client)
    ws_conn_count = await websocket.app.state.rate_limit_script(
        keys=[f"rl:ws_conn:{client_ip}"],
        args=[str(MATCH_RATE_WINDOW_SECONDS)],
    )
    if int(ws_conn_count) > WS_CONN_RATE_LIMIT:
        await websocket.close(code=4008, reason="Too many connections. Slow down.")
        return

    await websocket.accept()
    redis_client: redis.Redis = websocket.app.state.redis
    room_key = f"room:{channel_id}"
    ws_count_key = f"{room_key}:ws_count"
    group_size, age_group, cap_raw = await redis_client.hmget(
        room_key, "group_size", "age_group", "capacity"
    )
    queue_key = (
        f"waiting:{group_size}:{age_group}" if group_size and age_group else None
    )
    capacity = int(cap_raw) if cap_raw else GROUP_CAPACITIES.get(group_size or "", 2)

    pubsub = redis_client.pubsub()
    await pubsub.subscribe(channel_id)
    incremented = False

    try:
        occupancy = await redis_client.incr(ws_count_key)
        incremented = True
        await redis_client.expire(ws_count_key, ROOM_TTL_SECONDS)

        if await redis_client.exists(room_key):
            await redis_client.hset(room_key, "count", str(occupancy))
            await redis_client.expire(room_key, ROOM_TTL_SECONDS)
            if queue_key:
                await redis_client.lrem(queue_key, 0, channel_id)
                if occupancy < capacity:
                    await redis_client.rpush(queue_key, channel_id)
                    await redis_client.expire(queue_key, ROOM_TTL_SECONDS)

        await websocket.send_text(
            json.dumps({"type": "system", "event": "occupancy", "count": occupancy})
        )
        await redis_client.publish(
            channel_id,
            json.dumps({"type": "system", "event": "peer_joined", "count": occupancy}),
        )

        async def ws_to_redis() -> None:
            violation_count = 0
            msg_timestamps: deque[float] = deque()

            while True:
                message = await websocket.receive_text()
                now = time.monotonic()
                while (
                    msg_timestamps
                    and now - msg_timestamps[0] > WS_MSG_RATE_WINDOW_SECONDS
                ):
                    msg_timestamps.popleft()
                msg_timestamps.append(now)

                text_to_check = message
                message_id = None
                parsed_dict: dict | None = None
                try:
                    parsed = json.loads(message)
                    if isinstance(parsed, dict):
                        parsed_dict = parsed
                        text_to_check = str(parsed.get("text", ""))
                        message_id = parsed.get("id")
                except json.JSONDecodeError:
                    pass

                if parsed_dict and parsed_dict.get("type") == "report":
                    target_id = str(parsed_dict.get("targetId", "")).strip()
                    if target_id:
                        report_key = f"reports:{channel_id}:{target_id}"
                        report_count = await redis_client.incr(report_key)
                        await redis_client.expire(report_key, ROOM_TTL_SECONDS)
                        await websocket.send_text(
                            json.dumps(
                                {
                                    "type": "system",
                                    "event": "report_ack",
                                    "targetId": target_id,
                                    "count": report_count,
                                }
                            )
                        )
                    continue

                if len(msg_timestamps) > WS_MSG_RATE_LIMIT:
                    if len(msg_timestamps) > WS_MSG_RATE_LIMIT * 2:
                        await websocket.send_text(
                            json.dumps(
                                {
                                    "type": "system",
                                    "event": "kicked",
                                    "reason": "Slow down — rate limit exceeded.",
                                }
                            )
                        )
                        await websocket.close(
                            code=4008, reason="Slow down — rate limit exceeded."
                        )
                        return

                    await websocket.send_text(
                        json.dumps(
                            {
                                "type": "system",
                                "event": "message_blocked",
                                "messageId": message_id,
                                "reason": "Slow down — sending too fast.",
                            }
                        )
                    )
                    continue

                if len(text_to_check) > WS_MAX_MESSAGE_CHARS:
                    await websocket.send_text(
                        json.dumps(
                            {
                                "type": "system",
                                "event": "message_blocked",
                                "messageId": message_id,
                                "reason": f"Message too long (max {WS_MAX_MESSAGE_CHARS} chars).",
                            }
                        )
                    )
                    continue

                if BLOCKED_TERMS_PATTERN.search(text_to_check):
                    violation_count += 1

                    if violation_count >= 3:
                        await websocket.send_text(
                            json.dumps(
                                {
                                    "type": "system",
                                    "event": "kicked",
                                    "reason": "Talk respectfully or go touch grass.",
                                }
                            )
                        )
                        await websocket.close(
                            code=4008,
                            reason="Talk respectfully or go touch grass.",
                        )
                        return

                    await websocket.send_text(
                        json.dumps(
                            {
                                "type": "system",
                                "event": "message_blocked",
                                "messageId": message_id,
                                "reason": "Message blocked by moderation filter",
                            }
                        )
                    )
                    continue

                pipe = redis_client.pipeline()
                pipe.publish(channel_id, message)
                pipe.expire(room_key, ROOM_TTL_SECONDS)
                pipe.expire(ws_count_key, ROOM_TTL_SECONDS)
                if queue_key:
                    pipe.expire(queue_key, ROOM_TTL_SECONDS)
                await pipe.execute()

        async def redis_to_ws() -> None:
            async for message in pubsub.listen():
                if message.get("type") == "message":
                    data = message["data"]
                    if isinstance(data, bytes):
                        data = data.decode("utf-8")
                    await websocket.send_text(data)

        ws_task = asyncio.create_task(ws_to_redis())
        redis_task = asyncio.create_task(redis_to_ws())

        done, pending = await asyncio.wait(
            {ws_task, redis_task},
            return_when=asyncio.FIRST_COMPLETED,
        )
        for task in pending:
            task.cancel()
            try:
                await task
            except (asyncio.CancelledError, WebSocketDisconnect):
                pass
        for task in done:
            exc = task.exception()
            if exc and not isinstance(exc, (WebSocketDisconnect, asyncio.CancelledError)):
                raise exc
    except WebSocketDisconnect:
        pass
    finally:
        if incremented:
            remaining = max(0, await redis_client.decr(ws_count_key))
            if remaining == 0:
                await redis_client.expire(ws_count_key, 60)
            else:
                await redis_client.expire(ws_count_key, ROOM_TTL_SECONDS)
            await redis_client.publish(
                channel_id,
                json.dumps({"type": "system", "event": "peer_left", "count": remaining}),
            )
            if queue_key:
                await websocket.app.state.leave_room_script(
                    keys=[room_key, queue_key],
                    args=[channel_id, str(ROOM_TTL_SECONDS), "60"],
                )
        await pubsub.unsubscribe(channel_id)
        await pubsub.aclose()
