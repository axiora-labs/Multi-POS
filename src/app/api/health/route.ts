import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { envHealth } from '@/lib/env';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET() {
  const env = envHealth();
  const started = Date.now();
  let database = false;
  try {
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
      const { error } = await supabase.from('plans').select('code', { head: true, count: 'exact' }).limit(1);
      database = !error;
    }
  } catch { database = false; }
  const core = env.supabase_url && env.supabase_anon && env.supabase_service && database;
  return NextResponse.json({ status: core ? 'ok' : 'degraded', service: 'axiora', time: new Date().toISOString(), latency_ms: Date.now() - started, checks: { ...env, database } }, { status: core ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
