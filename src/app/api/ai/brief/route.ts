import { NextResponse } from 'next/server';
import { getAuthContext, can, workspaceLocked } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getWeather } from '@/lib/weather';
import { generateBrief, type BriefSnapshot } from '@/lib/ai';
import { getAiUsage, recordAiRun } from '@/lib/ai-limits';
import { mergeModuleSettings } from '@/lib/module-settings';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  if (workspaceLocked(ctx)) return NextResponse.json({ error: 'Your trial has ended. Request a plan to continue.' }, { status: 402 });
  if (!can(ctx, 'ai.brief')) return NextResponse.json({ error: 'Ask Axiora is not enabled on this plan.' }, { status: 402 });
  const body = await req.json().catch(() => ({}));
  const storeId = String(body.store_id || ctx.activeStore.id);
  const force = Boolean(body.force);
  if (!ctx.stores.some((s) => s.id === storeId)) return NextResponse.json({ error: 'Store access denied' }, { status: 403 });

  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);
  const { data: cached } = await supabase.from('ai_briefs').select('output_json,created_at').eq('store_id', storeId).eq('brief_date', today).maybeSingle();
  const usage = await getAiUsage(ctx, 'brief');
  const cooling = cached?.created_at ? Date.now() - new Date(cached.created_at).getTime() < 30 * 60 * 1000 : false;
  if (cached?.output_json && (!force || cooling)) {
    return NextResponse.json({ brief: { ...(cached.output_json as any), cached: true }, rate_limited: force && cooling, usage });
  }
  if (!usage.allowed) return NextResponse.json({ error: `Daily brief limit reached (${usage.dailyLimit}). You can read today's cached brief or upgrade.`, usage }, { status: 429 });

  const [{ data: snapshotData, error }, weather] = await Promise.all([
    supabase.rpc('get_brief_snapshot', { p_store_id: storeId }),
    getWeather(ctx.activeStore.district || 'Kandy'),
  ]);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const snapshot = snapshotData as BriefSnapshot;
  const brief = await generateBrief(snapshot, weather, ctx.tenant.name, ctx.profile?.full_name || ctx.user.email || undefined, mergeModuleSettings((ctx.tenant as any).module_settings).ai);
  const { error: saveError } = await supabase.from('ai_briefs').upsert({
    tenant_id: ctx.tenant.id, store_id: storeId, brief_date: today, status: 'ready',
    output_json: brief, model: brief.model, provider: brief.model === 'local-rules' ? 'local' : 'deepseek',
    prompt_version: '1.0', tokens: 0, cost_lkr: 0, created_by: ctx.user.id,
  }, { onConflict: 'tenant_id,store_id,brief_date' });
  await recordAiRun(ctx, 'brief', brief.model);
  if (saveError) return NextResponse.json({ brief, warning: saveError.message });
  return NextResponse.json({ brief, usage: { ...usage, usedToday: usage.usedToday + 1, usedMonth: usage.usedMonth + 1 } });
}
