# Start here — the only work left is keys

The application is complete. To run it locally, the local Supabase stack is already configured. To deploy it, replace the production values in `.env.local` with your own Supabase and DeepSeek keys.

> Never put `SUPABASE_SERVICE_ROLE_KEY` in a browser variable or commit it. It is server-only.

## 1. Supabase — required

1. Open [supabase.com/dashboard](https://supabase.com/dashboard) and sign in.
2. **New project** → choose your organisation → name it `axiora-smart-pos` → set a strong database password → choose **Southeast Asia (Singapore)** (`ap-southeast-1`) → create.
3. Wait for the project to finish provisioning.
4. Go to **Project Settings → API** and copy:
   - **Project URL** → `NEXT_PUBLIC_SUPABASE_URL`
   - **anon public** key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - **service_role** key → `SUPABASE_SERVICE_ROLE_KEY` (server-only)
5. Install the Supabase CLI if needed: `npm install -g supabase`
6. Link this folder to your project and push the schema:

```bash
cd axiora-smart-pos/app
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
```

`YOUR_PROJECT_REF` is the short reference in the project URL, for example `abcdefghijklmnop`.

7. In **Authentication → URL Configuration**:
   - **Site URL**: `https://your-domain.com`
   - **Redirect URLs**: add `https://your-domain.com/auth/callback`
   - For local work add `http://localhost:3000/auth/callback`
8. Optional: **Authentication → Providers → Email** — turn confirmation off for fast local setup, or leave it on. The `/auth/callback` route handles confirmation links.

The schema creates all tables, RLS policies, sale functions, plans and the three package feature sets. The app starts empty; **Create your shop** creates the owner, one shop and a 3-day trial. No products or customers are inserted for you.

### Local Supabase (already configured)

```bash
cd axiora-smart-pos/app
npm install
supabase start
supabase db reset       # migrations + global news
npm run dev
```

Open `http://localhost:3000`.

## 2. DeepSeek — AI brief and Ask Axiora

1. Open [platform.deepseek.com](https://platform.deepseek.com) and sign in.
2. Go to **API Keys → Create new key**.
3. Copy the key once (it is not shown again).
4. Add credit / a payment method under **Billing** if required by your account.
5. Put it in `.env.local`:

```env
DEEPSEEK_API_KEY=sk-...
DEEPSEEK_MODEL=deepseek-chat
DEEPSEEK_BASE_URL=https://api.deepseek.com
```

The app uses `deepseek-chat` by default and automatically retries with that stable model if a newer alias is unavailable. If the key is missing or the call fails, the Daily Brief still works from a deterministic local rules engine — the shop is never blocked.

The brief is **only generated when the owner taps the button**. It is cached per tenant, store and day, and limited to 5 runs per day with a 30-minute cooldown between refreshes.

## 3. Weather — optional

The free Open-Meteo endpoint works without a key. For production/commercial use:

1. Open [open-meteo.com](https://open-meteo.com/) and choose the commercial API option.
2. Get a customer API key.
3. Set:

```env
OPEN_METEO_API_KEY=your_key
OPEN_METEO_MODEL=best_match
```

Without a key the app calls the free endpoint and falls back to a local 7-day estimate if the network is unavailable.

## 4. App URL and deployment

```env
NEXT_PUBLIC_APP_URL=https://your-domain.com
```

### Vercel (recommended)

1. Push this folder to GitHub/GitLab.
2. Import the repository in [vercel.com/new](https://vercel.com/new).
3. Add every value from `.env.local` to **Project → Settings → Environment Variables**.
4. Deploy. Build command: `npm run build`.
5. Add the production domain to Supabase **Site URL** and **Redirect URLs**.

### Any Node host

```bash
npm ci
npm run build
npm start
```

The app needs Node 20+ and outbound HTTPS to Supabase, DeepSeek and Open-Meteo.

## 5. Platform admin (internal only)

A shop owner is **not** a platform admin. The `/admin` console is an internal Axiora tool.

Do not put admin credentials in the app and do not check them at runtime. Create a real Supabase Auth user once, then grant it platform-admin access:

1. Add temporary values to `.env.local`:

```env
ADMIN_EMAIL=admin@yourcompany.lk
ADMIN_PASSWORD=a-strong-password-at-least-10-chars
```

2. Run:

```bash
npm run admin:bootstrap
```

3. Sign in at `/login` with that email and password. You will land on `/admin`.
4. **Remove `ADMIN_PASSWORD` from `.env.local` immediately.** The password is now stored hashed by Supabase Auth; the script is no longer needed.

The script creates the Auth user if it does not exist and inserts the user into `platform_admins`. It never prints the password.

For a customer-facing deployment, keep this account on a separate email and enable MFA.

## 6. First account

There are no demo accounts and no sample shop data in this build.

After deployment:

1. Open the site and choose **Create your shop**.
2. Enter your business name, name, mobile number, trade, email and password.
3. You get a **3-day trial** and an empty workspace.
4. The guided setup asks for your first real product, then an optional customer, supplier and team member.
5. Ring your first sale.

The only preloaded content is the business-news feed. It contains no shop data.

## 7. Production launch

For the Vercel + Supabase + domain path, use **[DEPLOY.md](DEPLOY.md)**. It covers Auth redirect URLs, custom SMTP, migrations, environment variables, domain setup, health checks and plan activation.

## 8. Verify the installation

```bash
npm run doctor
npm run typecheck
npm run build
```

`npm run doctor` checks the Supabase URL, auth health and whether the schema is present. It never prints secret keys.

## 9. What to change later (not required to run)

- Add your logo at `public/logo.png` and regenerate `public/icons/icon-192.png` / `icon-512.png`.
- Replace the default news feed with your own curated content when ready.
- Connect a card/QR acquirer if you want to process payments rather than record them. The till already records cash, card, LankaQR, credit and split payments correctly in the ledger.
- Add SMTP in Supabase for production password-reset and confirmation emails.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Invalid API key` | Re-copy the anon key; make sure the URL has no trailing slash. |
| `relation does not exist` | Run `supabase db push` against the linked project. |
| Login loops | Add the exact domain to Supabase **Site URL** and **Redirect URLs**. |
| AI brief says `Local plan` | `DEEPSEEK_API_KEY` is missing or the API call failed. Check billing and the model name. |
| Weather is estimated | Open-Meteo is unreachable; the app uses its local fallback. |
| `permission denied` on a page | The account is not a member of that tenant, or its plan does not include the feature. |
