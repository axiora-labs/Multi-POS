# Deploy Axiora to Vercel

This is the production launch path. It assumes one Supabase project and one Vercel project.

## 1. Create the production Supabase project

1. Create a project at [supabase.com](https://supabase.com) in the region closest to Sri Lanka (Singapore is a good default).
2. Save the database password somewhere safe.
3. Install and log in to the Supabase CLI:

```bash
npm install -g supabase
supabase login
supabase link --project-ref YOUR_PROJECT_REF
```

4. Push every migration:

```bash
supabase db push
```

5. Load the global news seed. The seed contains **only six news posts** — no tenants, users, products or demo data. Run it once from the SQL editor or with `psql`:

```bash
psql "$SUPABASE_DB_URL" -f supabase/seed.sql
```

Do **not** run `supabase db reset` against production. It deletes data.

## 2. Configure Supabase Auth

In **Authentication → URL Configuration** set:

- **Site URL:** `https://YOUR_DOMAIN`
- **Redirect URLs:**
  - `https://YOUR_DOMAIN/auth/callback`
  - `https://YOUR_DOMAIN/reset-password`
  - `https://YOUR_DOMAIN/**` (only if you need deep-link callbacks)

In **Authentication → Providers → Email**:

- Enable email/password.
- Enable **Confirm email** for a public launch.
- Configure custom SMTP (Resend, Postmark, SES or your provider). Supabase’s shared SMTP is rate-limited and not suitable for marketing.
- Customise the confirmation and reset-password templates with the Axiora name and support email.

## 3. Configure Vercel

1. Push the repository to GitHub.
2. In Vercel, **Add New → Project** and import the repo.
3. Set **Root Directory** to `app` if you imported the whole `axiora-smart-pos` folder.
4. Framework preset: **Next.js**.
5. Build command: `npm run build`.
6. Install command: `npm ci`.
7. Add these Environment Variables for **Production** (and Preview if you use it):

| Variable | Required | Notes |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Server-only, never expose |
| `NEXT_PUBLIC_APP_URL` | Yes | `https://YOUR_DOMAIN` |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | Yes | e.g. `hello@your-domain.lk` |
| `NEXT_PUBLIC_SUPPORT_WHATSAPP` | Optional | Digits with country code |
| `DEEPSEEK_API_KEY` | Optional | AI disabled falls back to local rules |
| `DEEPSEEK_MODEL` | Optional | Default `deepseek-chat` |
| `OPEN_METEO_MODEL` | Optional | Default `best_match` |

Do **not** put `ADMIN_PASSWORD` in Vercel. It is only for the one-time local bootstrap.

8. Deploy.

## 4. Connect the domain

1. Vercel → Project → **Settings → Domains** → add `your-domain.lk` and `www.your-domain.lk`.
2. At your domain registrar, create the DNS records Vercel shows.
3. Wait for the certificate to become active.
4. Set `NEXT_PUBLIC_APP_URL` to the final `https://` domain and redeploy if it was different.
5. Update the Supabase Site URL and redirect URLs to the final domain.

## 5. Create the platform admin

Do this once, from your machine, using production Supabase values in `.env.local`:

```env
ADMIN_EMAIL=admin@your-domain.lk
ADMIN_PASSWORD=a-strong-password-at-least-10-chars
```

Then:

```bash
npm run admin:bootstrap
```

Sign in at `/login`; you will land on `/admin`. **Remove `ADMIN_PASSWORD` from `.env.local` afterwards.** Full details: [SETUP.md](SETUP.md#5-platform-admin-internal-only).

## 6. Validate after deploy

Open:

- `https://YOUR_DOMAIN/` — landing page, footer legal links
- `https://YOUR_DOMAIN/signup` — create a real test account
- `https://YOUR_DOMAIN/api/health` — expect `status: "ok"` and `database: true`
- `https://YOUR_DOMAIN/sitemap.xml`
- `https://YOUR_DOMAIN/robots.txt`
- `https://YOUR_DOMAIN/privacy`, `/terms`, `/refund-policy`, `/security`, `/contact`

Then complete the module setup guide at `/app/get-started`, add one real product and ring one test sale. Delete the test shop before marketing if you do not want it in the database.

## 7. Billing at launch

The launch workflow is **manual activation**:

1. Owner sends a plan request from `/app/billing`.
2. Admin sees it in `/admin/billing`.
3. After payment is arranged, admin approves. The plan and active status are applied automatically.
4. The owner keeps all data.

This deliberately avoids storing card data and lets you launch before a gateway merchant account is ready. Add PayHere or a card acquirer later if you want automatic checkout.

The 3-day trial ends with a lock screen; the owner can still reach billing, request activation and contact support. The database is not deleted.

## 8. Operations checklist

- [ ] Supabase automated backups enabled
- [ ] Custom SMTP tested (confirmation + reset password)
- [ ] Supabase Auth Site URL and redirect URLs set
- [ ] `SUPABASE_SERVICE_ROLE_KEY` is server-only
- [ ] `NEXT_PUBLIC_APP_URL` matches the live domain
- [ ] `/api/health` returns 200
- [ ] Test signup, login, reset password and email confirmation
- [ ] Test a sale and receipt
- [ ] Test logo upload
- [ ] Test plan request and admin approval
- [ ] Review Privacy, Terms and Refund pages with your legal adviser
- [ ] Configure a support inbox and response time
- [ ] Set up uptime monitoring on `/api/health`
- [ ] Keep a rollback deployment in Vercel

## 9. Security notes

- Never commit `.env.local`.
- Never expose the service-role key in client code.
- Use a separate platform-admin email from the shop owner.
- Turn on MFA for the Supabase account and Vercel account.
- Rotate the service-role key if it leaks; redeploy.
- Review the audit log for unusual activity.
