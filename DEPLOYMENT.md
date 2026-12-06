# Deployment guide

Backend on Render (free), frontend on Vercel (free). Order matters: backend first, then frontend, then connect them with CORS.

## 0. Before you start

- Push the project to GitHub. Make sure `.env`, `app.db`, `chroma_db/`, `.venv/` and `node_modules/` are in `.gitignore`.
- Use a new Gemini API key. Never commit it; it only goes into the Render dashboard.
- Keep `samples/` in the repo. The server loads it on startup (see "Free tier behavior").

## 1. Deploy the backend to Render

1. Render dashboard > New > Blueprint > pick your repo. Render reads `render.yaml`.
   (Manual alternative: New > Web Service, then use the values in the table below.)
2. When asked, fill the two secret values:
   - `GEMINI_API_KEY`: your new key
   - `CORS_ORIGINS`: leave a placeholder for now, for example `http://localhost:5173`
3. Deploy. First build takes a few minutes.
4. Check `https://<your-service>.onrender.com/api/health` returns `{"status":"ok"}` and `/docs` opens.

| Setting | Value |
|---|---|
| Runtime | Python 3 (`PYTHON_VERSION=3.11.9`) |
| Build command | `pip install -r requirements.txt` |
| Start command | `uvicorn main:app --host 0.0.0.0 --port $PORT` |
| Health check path | `/api/health` |

**Environment variables**

| Variable | Example | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | secret | Gemini key (`GOOGLE_API_KEY` also works) |
| `LLM_MODEL` | `gemini-3.5-flash-lite` | Any Gemini model your key can use |
| `CHROMA_PERSIST_DIR` | `./chroma_db` | Where ChromaDB stores vectors |
| `DATABASE_URL` | `sqlite:///./app.db` | SQLite file (only `sqlite:///` URLs are supported) |
| `CORS_ORIGINS` | `https://your-app.vercel.app` | Comma-separated allowed frontend origins, no trailing slash |
| `CORS_ORIGIN_REGEX` | `https://.*\.vercel\.app` | Optional, also allows Vercel preview URLs |
| `SEED_SAMPLES` | `true` | Loads `samples/` on startup when the library is empty |

## 2. Deploy the frontend to Vercel

1. Vercel > Add New > Project > pick the same repo.
2. Set **Root Directory** to `frontend`. Framework preset: Vite (build `npm run build`, output `dist`).
3. Add the environment variable `VITE_API_URL` = `https://<your-service>.onrender.com` (no trailing slash).
4. Deploy. `frontend/vercel.json` rewrites all routes to `index.html`, so refreshing `/history/3` works.

`VITE_API_URL` is baked in at build time. If you change it, redeploy the frontend.

## 3. Connect them

1. Copy the Vercel URL, for example `https://doc-assistant.vercel.app`.
2. In Render > Environment, set `CORS_ORIGINS` to that URL and save. Render redeploys.
3. Open the Vercel URL, switch roles and ask a question.

## Free tier behavior (read this)

Render's free web service has an ephemeral filesystem. Local changes are lost whenever the service redeploys, restarts or spins down. This project keeps both its SQLite database and its ChromaDB folder on that disk, so after any of those events:

| What | Result |
|---|---|
| Uploaded documents and their vectors | Gone |
| Question history | Gone |
| Sample documents | Reloaded automatically if `SEED_SAMPLES=true` |

Other free-tier behavior:

- The service spins down after 15 minutes without traffic and takes about a minute to start again. The first request after a pause is slow, and the sample documents take a short while to reload after it.
- Render can also restart a free service at any time.
- Free instances have limited memory (about 512 MB) and a monthly pool of free instance hours.

**Options if you need data to survive**

1. Paid Render instance with a persistent disk mounted at `/var/data`. Set `CHROMA_PERSIST_DIR=/var/data/chroma` and `DATABASE_URL=sqlite:////var/data/app.db` (four slashes for an absolute path).
2. Move metadata to Render Postgres and vectors to a hosted vector database. This needs code changes, since the app currently supports SQLite only.

For a portfolio demo, the free tier with `SEED_SAMPLES=true` is enough: visitors always find working sample data.

## Troubleshooting

| Symptom | Fix |
|---|---|
| Browser console shows a CORS error | `CORS_ORIGINS` must match the Vercel URL exactly (https, no trailing slash). Preview deployments need `CORS_ORIGIN_REGEX`. |
| Frontend calls `localhost` or its own domain | `VITE_API_URL` is missing or was added after the build. Set it and redeploy. |
| 404 when refreshing a page | `frontend/vercel.json` is missing, or Root Directory is not `frontend`. |
| `/api/ask` returns 502 | Check Render logs: invalid `GEMINI_API_KEY`, or `LLM_MODEL` not available to your key. |
| Library is empty after a while | The free instance restarted; wait for the seed to finish, or upload again. |
| Render build fails on dependencies | Keep `PYTHON_VERSION=3.11.9`; very new Python versions may lack wheels. |

## Security note

The app has no login, and the role is chosen in the browser. Anyone with the URL can upload, delete and spend your Gemini quota. For a public demo, set a quota limit on the key in Google AI Studio and keep nothing confidential in it. For real use, add authentication first.
