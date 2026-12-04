# anon.chat

Stateless anonymous matchmaking and real-time chat relay.

## Architecture

- **Backend (`backend/main.py`)**: Stateless FastAPI service with zero in-memory room or WebSocket connection state.
  - `POST /api/match`: Runs an atomic Redis Lua script (`MATCHMAKE_LUA`) to pair users by `age_group`, `group_size`, `hobbies`, and `mbti`, returning `{ "channel_id": "..." }`.
  - `WS /ws/{channel_id}`: Dumb bidirectional relay between the WebSocket and Redis Pub/Sub (`redis.publish` / `pubsub.listen`).
- **Frontend (`frontend/`)**: React + TypeScript + Tailwind CSS + Zustand SPA.
  - Desktop (`>= 768px`): Fixed left sidebar matchmaking form + right main area (starlit placeholder when unmatched, live chat feed when matched).
  - Mobile (`< 768px`): Full-screen matchmaking form that slides to a full-screen chat view with a **Leave / New Match** header action.

## Running Locally

### 1. Start Redis

Using Docker Compose:
```sh
docker compose up -d
```

Or using a local Redis installation:
```sh
redis-server
```

### 2. Start the FastAPI Backend

```sh
cd backend
cp .env.example .env
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

### 3. Start the React Frontend

```sh
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` and `/ws` to `http://localhost:8000` automatically.
