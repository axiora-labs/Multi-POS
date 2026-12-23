import { NextResponse } from 'next/server';
import { getAuthContext, can, workspaceLocked } from '@/lib/auth';

import { createClient } from '@/lib/supabase/server';
import { getWeather } from '@/lib/weather';
import { newsImpact, type BriefSnapshot } from '@/lib/ai';
import { getAiUsage, recordAiRun } from '@/lib/ai-limits';

export const runtime = 'nodejs';
export const maxDuration = 60;

export async function POST(req: Request) {
  const ctx = await getAuthContext();
  if (!ctx) return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
  if (workspaceLocked(ctx)) return NextResponse.json({ error: 'Your trial has ended. Request a plan to continue.' }, { status: 402 });
  if (!can(ctx, 'ai.news')) return NextResponse.json({ error: 'News analysis is not included in this plan.' }, { status: 402 });
  const usage = await getAiUsage(ctx, 'news');
  if (!usage.allowed) return NextResponse.json({ error: `Daily news analysis limit reached (${usage.dailyLimit}).`, usage }, { status: 429 });
  const body = await req.json().catch(() => ({}));
  const postId = String(body.post_id || '');
  const language = ['en','si','ta'].includes(body.language) ? body.language : 'en';
  if (!postId) return NextResponse.json({ error: 'Missing post.' }, { status: 400 });
  const supabase = await createClient();
  const [{ data: post }, { data: snapshotData }, weather] = await Promise.all([
    supabase.from('news_posts').select('*').eq('id', postId).maybeSingle(),
    supabase.rpc('get_brief_snapshot', { p_store_id: ctx.activeStore.id }),
    getWeather(ctx.activeStore.district || 'Kandy'),
  ]);
  if (!post) return NextResponse.json({ error: 'Post not found.' }, { status: 404 });
  const suffix = language === 'en' ? '' : `_${language}`;
  const localized = { ...(post as any), title: (post as any)[`title${suffix}`] || post.title, summary: (post as any)[`summary${suffix}`] || post.summary, body: (post as any)[`body${suffix}`] || post.body };
  const impact = await newsImpact(localized, ctx.tenant.name, ctx.tenant.category, snapshotData as BriefSnapshot, weather, language);
  await recordAiRun(ctx, 'news', process.env.DEEPSEEK_API_KEY ? (process.env.DEEPSEEK_MODEL || 'deepseek-chat') : 'local-rules');
  return NextResponse.json(impact);
}
