export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const missing = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY', 'SUPABASE_SERVICE_ROLE_KEY', 'NEXT_PUBLIC_APP_URL'].filter((k) => !process.env[k]);
  if (missing.length) console.error(`[axiora] Missing production environment: ${missing.join(', ')}. Check /api/health and DEPLOY.md.`);
}
