# Architecture

## Data Flow (High Level)
User input → Canvas (preview) → batch points (16ms) → WebSocket → Server
→ broadcast to room → Clients apply ops → Canvas redraw.

## WebSocket Protocol (JSON messages)
- `join` {roomId, user} → server responds `init` {users, ops}
- `cursor` {x, y}
- `stroke_begin` {sid, color, width, x, y}
- `stroke_point` {sid, x, y}  (batched array form also supported)
- `stroke_end` {sid}
- `undo` / `redo`
- `rebuild` {ops}  (server sends when history changes, clients clear & replay)

`sid` is a stroke id created by the client for that stroke.

## Undo/Redo Strategy (Global)
Server keeps two stacks:
- `history` → list of stroke operations (each is {sid, color, width, points[]})
- `undone`  → stack for redo.

On `undo`: last stroke is popped from `history` to `undone`, server broadcasts `rebuild` with active history.
On `redo`: pop from `undone` back to `history`, broadcast `rebuild`.

This guarantees the canvas is consistent for all clients (simple, deterministic).

## Conflict Resolution
Because drawing is append‑only strokes, conflicts reduce to stroke order.
We serialize by the server receive order. For `undo`, we rebuild the canvas deterministically from `history`.

## Performance Choices
- Batching points every 16ms before sending to the server (reduce WS events).
- On rebuild, clients clear and replay strokes using `requestAnimationFrame` to keep the UI responsive.
- Lightweight cursor indicators updated at ~30Hz (throttled).

