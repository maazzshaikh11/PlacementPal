# Deployment and verification

The frontend is a Vite SPA. The backend is `server.js` at the repository root;
it runs Express and invokes Python for XGBoost. Supabase remains the database,
authentication, storage, and edge-function provider.

## Vercel frontend

Import this repository, select Vite, use `npm run build`, and publish `dist`.
`vercel.json` includes the fallback needed to refresh nested SPA routes.
Configure these build environment variables before deploying:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`
- `VITE_API_BASE_URL`: the Render HTTPS origin without a trailing slash
- `VITE_ADMIN_EMAIL`: optional UI configuration; backend authorization uses the database role

Never add service-role, AI, or mail-provider secrets with a `VITE_` prefix.

## Render backend

Use the root `Dockerfile` or import `render.yaml` as a Blueprint. Select the Free
plan. The container includes Node 22, Python, NumPy, XGBoost, the trained model,
its feature order, and bundled learning resources. The health endpoint is `/health`.
No persistent disk is required because application data belongs in Supabase.

Set the environment variables listed in `render.yaml`. `FRONTEND_URL` must match
the actual Vercel origin, including `https://`. Multiple exact origins can be
comma-separated. Do not copy the local Mac `PYTHON_PATH`; the container defines it.

The backend validates Supabase session tokens on every route except `/health`.
Email routes additionally require the `tpo` database role. Progress routes only
permit access to the verified user's own records.

## Placement email via Gmail SMTP

Render Free blocks outbound Gmail SMTP. Set `EMAIL_USER` and `EMAIL_PASS` on
Vercel using the Gmail address and its app password. Set the same randomly
generated `SMTP_RELAY_TOKEN` on Render and Vercel as a server-only secret. On
Render set `SMTP_RELAY_URL` to your Vercel origin plus `/api/placement-mail`.
For local development, leave both relay variables unset to send directly via SMTP.

Render Free also sleeps after 15 minutes of inactivity; the first request after
sleep can take about a minute. See https://render.com/docs/free.

## Checks before release

Run `npm test`, `npm run lint`, `npx tsc --noEmit -p tsconfig.app.json`, and
`npm run build`. The automated tests cover API URL selection and session headers,
backend authentication and role checks, progress ownership, and resource loading.
They use mocked Supabase responses and do not establish live service connectivity.

Then run the frontend and backend with network and local-server permissions, and
verify student registration/login, PDF analysis, assessment generation/submission,
XGBoost prediction, resource loading, progress persistence, and TPO access. Use
only explicitly authorized recipients to test placement email delivery.

After deployment, repeat the checks at the HTTPS URLs, refresh a nested frontend
route directly, inspect browser console/network errors, and verify Supabase Auth's
Site URL/redirect allowlist and all edge functions used by the frontend.

For a local model check, install `requirements.txt` into a Python 3.11 virtual
environment and set `PYTHON_PATH` to that environment's Python executable.
