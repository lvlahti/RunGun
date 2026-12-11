# RunGun

RunGun is a self-hosted browser arena shooter for 2–4 friends. Choose a fighter, create a room, and share its invite link. Four rotating arenas feature tethered platforms, lifts, spring pads and cover. The first player to win the configured number of rounds wins the match. Players who lose a round choose an upgrade for the rest of the match.

## Run with Docker

Run these commands on your server with Docker and the Compose plugin installed.

```sh
git clone https://github.com/lvlahti/RunGun.git
cd RunGun
docker compose up -d --build --wait
```

Open `http://YOUR_SERVER_IP:3000` in your browser. Other players must be able to reach that address. Create a room, copy the invite link, and start once at least two players have joined. Compose publishes TCP port `3000` by default.

For a public HTTPS address, point a domain at the server and put a TLS reverse proxy in front of RunGun. Set the local bind address and public origin in `.env` beside `compose.yaml`.

```dotenv
RUN_GUN_BIND=127.0.0.1
PUBLIC_ORIGIN=https://play.example.com
```

If Caddy runs on the same host, add this block to its Caddyfile.

```caddyfile
play.example.com {
    reverse_proxy 127.0.0.1:3000
}
```

Use the real domain in both files, then rerun `docker compose up -d --build --wait`. The proxy must forward WebSocket upgrades on `/ws`. Caddy's `reverse_proxy` handles them. Use one RunGun process per public endpoint because rooms and reconnect tokens live in memory and reset when the server restarts. [Caddy reverse proxy documentation](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)

| Setting | Default | Effect |
| --- | --- | --- |
| `RUN_GUN_BIND` | `0.0.0.0` | Address where Compose publishes the game. |
| `RUN_GUN_PORT` | `3000` | Published port on the Docker host. |
| `PUBLIC_ORIGIN` | Request host | Optional public origin, such as `https://play.example.com`. Use the scheme, hostname and any non-default port, with no path or trailing slash. |
| `MAX_ROOMS` | `100` | Maximum number of simultaneous rooms. |
| `HOST`, `PORT` | `0.0.0.0`, `3000` | Bind address and port for a direct Node run. Compose sets the container values. |

`GET /healthz` returns `{"ok":true}` while the server is accepting HTTP requests. Use `docker compose logs -f` for the server log.

## Play

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | A/D or left/right | Left/right buttons |
| Jump | Space, W, or up | Jump |
| Aim and fire | Mouse and left click. J fires along the current aim. | Tap or hold on the arena. |
| Shield | Right click or K | Shield |
| Reload early | R | Reload |

Survive to win the round. A shield reflects weaker projectiles during its first 145 milliseconds and absorbs incoming shots for the rest of its activation. Landing on a spring pad throws your fighter upward. If 60 seconds elapse with multiple survivors, the highest remaining percentage of health wins. Ties award no point. Between rounds, eligible players have 14 seconds to pick from their own offers. The first option is applied at the deadline when a player hasn't picked. The host chooses the starting arena and a match target of 3, 5, or 7 wins.

A dropped seat is reserved for 20 seconds after the server detects the disconnect. The same tab can reconnect or refresh during that window. Closing the last seat releases the room. A player alone after their opponents leave wins by forfeit.

## Run locally and customize

Use Node.js 24 or newer.

```sh
npm ci
npm test
npm start
```

Open `http://localhost:3000` in two browser tabs with different callsigns. `npm run dev` watches imported JavaScript. Restart the server after changing static files or art, then refresh the browser. The editable game content lives in these files.

| Change | File |
| --- | --- |
| Arena layouts, platform motion, fighter silhouettes, spawn positions, cards, starting stats and caps | [`public/content.js`](public/content.js) |
| Movement, gravity, and collision | [`src/physics.js`](src/physics.js) |
| Combat, match progression, drafting, and timing | [`src/game.js`](src/game.js) |
| Room lifecycle, validation, WebSocket protocol, and hosting | [`src/server.js`](src/server.js) |
| Art and particle drawing, interface, controls, and sound | [`public/renderer.js`](public/renderer.js), [`public/client.js`](public/client.js), [`public/styles.css`](public/styles.css) |

To add an arena, give it a unique ID, palette, platform rectangles, and four spawn positions above reachable static platforms. Coordinates use a 1152 × 648 field, with Y increasing downwards. `oneWay` permits players to jump through a platform from below. Set `motion` on a one-way platform, using `x` and `y` amplitudes in pixels, `period` in seconds, and optional `phase` in radians. `tether` places its visible anchor and `spring` sets its launch speed. The server calculates motion and carries riders with the platform. To add a card, give it a key, display text, and a set of `add` or `multiply` stat changes. `maxCopies` sets the per-match limit for that card. Run the tests after editing content.

The Node server simulates movement, impacts, damage, score and drafts at 60 ticks per second. Players send control inputs over a same-origin WebSocket and receive 20 snapshots per second during play. The browser interpolates between snapshots and draws the arena with Canvas 2D. The single runtime package is [ws](https://www.npmjs.com/package/ws), which is MIT licensed.

## Relationship to ROUNDS

RunGun is an original implementation of the platform-duel and between-round upgrade loop. It has its own physics, fighters, artwork, sound, arenas, deck and network protocol. It is standalone and plays between RunGun browsers. [Landfall's ROUNDS](https://landfall.se/rounds)

| Reference inspected | Contents and dependencies | License found |
| --- | --- | --- |
| [UnboundLib](https://github.com/Rounds-Modding/UnboundLib) | .NET Framework 4.6.1 utilities for plugins, cards and maps. The build references the installed game's `Assembly-CSharp`, Unity and Photon assemblies, and the package uses BepInEx and MMHook. [Project file](https://github.com/Rounds-Modding/UnboundLib/blob/main/UnboundLib/UnboundLib.csproj) | No standalone license identified in the reviewed repository. |
| [RoundsWithFriends](https://github.com/olavim/RoundsWithFriends) | Multiplayer extension for installed ROUNDS. It requires BepInEx, UnboundLib 2.11.0 or later, and the game's Unity and Photon assemblies. [Project file](https://github.com/olavim/RoundsWithFriends/blob/main/RoundsWithFriends/RoundsWithFriends.csproj) | [GNU GPL v3](https://github.com/olavim/RoundsWithFriends/blob/main/LICENSE) |
| [ROUNDS.py](https://github.com/Scyye/ROUNDS.py) | Python card-mod generator with a .NET 6 build step. It produces Thunderstore mod packages for installed ROUNDS. [Usage documentation](https://github.com/Scyye/ROUNDS.py#how-to-use) | No standalone license identified in the reviewed repository. |

An authorized browser port would require the Unity source project, target-compatible dependencies, and distribution rights for the game and its assets. The three references supply modding tools for an existing installation. RunGun uses original code and assets under the repository's [MIT license](LICENSE).
