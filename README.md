# Zeno

Smoothie dashboard with a 3D menu, an admin panel and a small Node backend.

## Pages

- `index.html` - the site (3D smoothie cups, bowls, cookies, merchandise)
- `admin.html` - menu manager

## Run the backend

```bash
node server/server.js
# or
npm start
```

Then open:

- Site: http://localhost:8787
- Admin: http://localhost:8787/admin.html

Default admin passcode: `zeno-admin`
Change it with the `ADMIN_PASSWORD` environment variable:

```bash
ADMIN_PASSWORD="my-strong-pass" node server/server.js
```

## API

| Method | Path | Auth | What it does |
|---|---|---|---|
| GET | `/api/products` | no | Current catalogue |
| PUT | `/api/products` | yes | Replace the catalogue |
| POST | `/api/login` | - | Start a session (`{ password }`) |
| POST | `/api/logout` | - | End the session |
| GET | `/api/session` | - | `{ authenticated }` |

The admin session is an HttpOnly, SameSite=Strict cookie. Login attempts are rate limited (5 per 10 minutes per IP). The catalogue is stored in `server/data/products.json`.

## Without the backend

Opening `index.html` directly (or on GitHub Pages) still works: the site uses `data.js`, and the admin falls back to browser-only localStorage edits.

## Deployment

GitHub Pages serves the static site only. The backend needs a Node host (Render, Railway, Fly.io and similar).

### Render

`render.yaml` is included. On Render: **New → Blueprint → connect this repository**. Render creates a free web service running `node server/server.js`.

Then set the admin passcode in the Render dashboard: **Service → Environment → `ADMIN_PASSWORD`** (marked `sync: false`, so it is never stored in the repository). Deploy and open the service URL.

Note: on Render's free plan the disk is ephemeral, so `server/data/products.json` resets on redeploy or restart. For permanent storage attach a disk (paid plans) or use a database.
