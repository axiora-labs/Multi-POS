import { NextResponse } from 'next/server';
import { getAuthContext, can, workspaceLocked } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { getWeather } from '@/lib/weather';
import { chatWithAxiora, type BriefSnapshot } from '@/lib/ai';
import { getAiUsage, recordAiRun } from '@/lib/ai-limits';
import { mergeModuleSettings } from '@/lib/module-settings';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  if (workspaceLocked(ctx)) return NextResponse.json({ error: 'Your trial has ended. Request a plan to continue.' }, { status: 402 });
  if (!can(ctx, 'ai.copilot')) return NextResponse.json({ error: 'Ask Axiora is not enabled on this plan.' }, { status: 402 });
  const usage = await getAiUsage(ctx, 'chat');
  if (!usage.allowed) return NextResponse.json({ error: `Daily AI limit reached (${usage.dailyLimit}). Upgrade for more.`, usage }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const question = String(body.question || '').trim();
  if (!question) return NextResponse.json({ error: 'Ask a question.' }, { status: 400 });
  const storeId = String(body.store_id || ctx.activeStore.id);
  if (!ctx.stores.some((s) => s.id === storeId)) return NextResponse.json({ error: 'Store access denied' }, { status: 403 });

  const supabase = await createClient();
  const [{ data: snapshotData }, weather] = await Promise.all([
    supabase.rpc('get_brief_snapshot', { p_store_id: storeId }),
    getWeather(ctx.activeStore.district || 'Kandy'),
  ]);
  if (!snapshotData) return NextResponse.json({ error: 'Could not read the shop data.' }, { status: 400 });
  const answer = await chatWithAxiora(question, snapshotData as BriefSnapshot, weather, (body.history || []).slice(-6), mergeModuleSettings((ctx.tenant as any).module_settings).ai);
  await supabase.from('ai_messages').insert([
    { tenant_id: ctx.tenant.id, store_id: storeId, user_id: ctx.user.id, role: 'user', content: question },
    { tenant_id: ctx.tenant.id, store_id: storeId, user_id: ctx.user.id, role: 'assistant', content: answer },
  ]);
  await recordAiRun(ctx, 'chat', process.env.DEEPSEEK_API_KEY ? (process.env.DEEPSEEK_MODEL || 'deepseek-chat') : 'local-rules');
  return NextResponse.json({ answer, usage: { ...usage, usedToday: usage.usedToday + 1, usedMonth: usage.usedMonth + 1 } });
}
