import { createClient } from '@supabase/supabase-js';

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';

  console.log('\nAxiora platform-admin bootstrap\n────────────────────────────────');
  if (!url || !serviceKey) {
    console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    process.exit(1);
  }
  if (!email || !password) {
    console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env.local first.');
    console.error('Use a dedicated email and a strong password. Remove ADMIN_PASSWORD afterwards.');
    process.exit(1);
  }
  if (password.length < 10) {
    console.error('Use a password of at least 10 characters for a platform admin.');
    process.exit(1);
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  let userId: string | undefined;
  const { data: list, error: listError } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (listError) {
    console.error('Could not read Auth users:', listError.message);
    process.exit(1);
  }
  const existing = list.users.find((u) => (u.email || '').toLowerCase() === email);

  if (existing) {
    userId = existing.id;
    console.log('Auth user    : already exists');
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: 'Axiora Admin' },
    });
    if (error || !data.user) {
      console.error('Could not create Auth user:', error?.message);
      process.exit(1);
    }
    userId = data.user.id;
    console.log('Auth user    : created');
  }

  const { error: adminError } = await admin
    .from('platform_admins')
    .upsert({ user_id: userId }, { onConflict: 'user_id' });
  if (adminError) {
    console.error('Could not grant platform admin:', adminError.message);
    process.exit(1);
  }

  console.log('Admin email  :', email);
  console.log('Access       : /admin');
  console.log('\nDone. Sign in with that email. Remove ADMIN_PASSWORD from .env.local now.\n');
}

main().catch((e) => { console.error(e); process.exit(1); });
