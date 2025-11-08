# Collaborative Canvas (Vanilla JS + WebSocket)

## Quick Start
```bash
npm install
npm start
# open http://localhost:3000 in two browser windows/tabs
```
No frameworks, only native Canvas API and `ws` on the server.

## Test with Multiple Users
Open the app in multiple tabs or different browsers. Each user gets a random name and color.
Try drawing simultaneously, moving the cursor, and using Undo/Redo.

## Known Limitations
- No authentication.
- State resets on server restart (in‑memory only).
- Undo/Redo is global (last operation among all users).

## Time Spent
~5–6 focused hours including writing docs and polishing code.
