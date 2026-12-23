import { createClient } from '@supabase/supabase-js';

async function main() {
  const required = ['NEXT_PUBLIC_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_ANON_KEY'];
  const missing = required.filter((k) => !process.env[k]);
  console.log('\nAxiora doctor\n─────────────');
  if (missing.length) {
    console.error(`Missing: ${missing.join(', ')}`);
    console.error('Copy .env.example to .env.local and fill the Supabase values.\n');
    process.exit(1);
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  console.log('Supabase URL :', url);
  try {
    const health = await fetch(`${url}/auth/v1/health`, { headers: { apikey: anon } });
    console.log('Auth health  :', health.ok ? 'OK' : `HTTP ${health.status}`);
  } catch (e) {
    console.error('Auth health  : unreachable', e instanceof Error ? e.message : e);
  }
  const supabase = createClient(url, anon);
  const { error: plansError } = await supabase.from('plans').select('code').limit(1);
  console.log('Schema       :', plansError ? `NOT READY (${plansError.message})` : 'OK');
  if (!plansError) {
    if (service) {
      const headers = { apikey: service, Authorization: `Bearer ${service}` };
      const [tenants, products] = await Promise.all([
        fetch(`${url}/rest/v1/tenants?select=id`, { headers }).then((r) => r.json()).catch(() => null),
        fetch(`${url}/rest/v1/products?select=id`, { headers }).then((r) => r.json()).catch(() => null),
      ]);
      console.log('Tenants      :', Array.isArray(tenants) ? tenants.length : 'could not read');
      console.log('Products     :', Array.isArray(products) ? products.length : 'could not read');
    } else {
      console.log('Tenants      : service-role key not set (RLS hides anon counts)');
      console.log('Products     : service-role key not set');
    }
  }
  console.log('DeepSeek key :', process.env.DEEPSEEK_API_KEY ? 'configured' : 'not set — local fallback will be used');
  console.log('Weather key  :', process.env.OPEN_METEO_API_KEY ? 'configured' : 'free endpoint (no key)');
  console.log('App URL      :', process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000');
  console.log('\nNext: npm run dev, then open http://localhost:3000\n');
}

main().catch((e) => { console.error(e); process.exit(1); });
