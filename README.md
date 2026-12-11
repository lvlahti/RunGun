# RunGun — Roundshot Online

A browser-based online platform shooter rebuilt from Roundshot Sandbox 0.3. The earlier game implementation is replaced; its Git history is retained.

## Play
- Open the same server URL on each computer, customize a fighter, enter a callsign, create a lobby or join with its six-character code.
- 2–16 human players. Free-for-all Deathmatch or Team Deathmatch with eight freely selectable teams. No fixed team sizes; at least two occupied teams required. Friendly fire is off.
- First player or team to win 10 elimination rounds wins the match. Each round randomly selects one of the 14 original arenas without repeats until the shuffled pool is exhausted. Last surviving side wins; simultaneous elimination or a 120-second timeout is a draw. Three-second winner announcement, then losing players pick one of five random power cards (12-second deadline, random fallback); upgrades stack until match end. no respawns until the next round. Return to lobby for a rematch.
- A/D or arrows move; W/Space/Up jumps; mouse aims and fires. S crouches, gravity curves projectile trajectories. Three bullets per base magazine, 1.5-second automatic reload, 34 damage per hit, full health and ammunition each round, brief spawn protection.
- All 14 redesigned mirrored maps retain 1280 × 720 dimensions, fully visible without scrolling. Three or more opposing sides use smaller fighters and denser platforms. Moving, destructible and rope platforms and lava/void are carried over from the source design.
- The Node server owns physics, hits, ammunition, team membership and scores. Clients send input only. WebSocket snapshots run at 30 Hz; simulation runs at 60 Hz. The browser predicts local movement, reconciles against acknowledged server inputs, interpolates remote entities and displays round-trip ping. Rejoin is available for a short disconnect while the page remains open.

## Run
Requires Node 24+.
```sh
npm ci
npm test
npm start
```
Open http://localhost:3000 (other players use the server LAN/public address). Or run `docker compose up -d --build`. Health check: `/healthz`.

For public HTTPS deployment put the server behind a reverse proxy with WebSocket upgrade support for `/ws` (HTTP/1.1), and set PUBLIC_ORIGIN to the exact public HTTPS origin, without a trailing slash. Set RUN_GUN_BIND=127.0.0.1 when using a reverse proxy on the same machine. PORT defaults to 3000, MAX_ROOMS defaults to 100. Room data is in memory; use one server instance per deployment. GitHub Pages alone cannot run the authoritative server.
