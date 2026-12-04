# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Gen Z users, especially people in their twenties—both loners and extroverts—who want to meet new people or simply talk with someone anonymously.

## Product Purpose

Pair people into ephemeral 1-on-1 or small-group chat rooms based on age group, group size, hobbies, and MBTI, letting them start talking immediately without friction.

## Positioning

Instant anonymous matching with zero accounts, zero persisted chat history, and preference-based room pairing backed by a stateless relay.

## Operating Context

Primary usage is on mobile phones (fast, fluid, animated transitions between matchmaking and active chat), with a split-screen layout on desktop PCs.

## Capabilities and Constraints

- No login or user accounts.
- No persisted chat history once a session ends.
- Bad-word moderation covering both Hindi and English.
- Ephemeral rooms and Pub/Sub routing live in Redis; the backend holds no session state in RAM.

## Product Principles

- Zero-friction entry: open the app, pick preferences, and enter a room in seconds.
- Ephemeral by default: no accounts, no stored transcripts, clean exit to find a new match.
- Mobile-first fluidity: fast, responsive, and tactile on phones, expanding cleanly to split-screen on desktop.
- Safe baseline: filter abusive language across both Hindi and English.

## Accessibility & Inclusion

- Optimized for mobile viewports first, with keyboard-accessible controls and reduced-motion support.
