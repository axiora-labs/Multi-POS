import { createClient } from '@/lib/supabase/server';
import type { AuthContext } from '@/lib/types';

export type AiKind = 'brief' | 'chat' | 'news';
export type AiUsage = {
  allowed: boolean;
  usedToday: number;
  dailyLimit: number;
  usedMonth: number;
  monthlyLimit: number;
  feature: boolean;
};

const dailyKey: Record<AiKind, string> = { brief: 'ai_brief_daily', chat: 'ai_chat_daily', news: 'ai_news_daily' };
const monthlyKey: Record<AiKind, string> = { brief: 'ai.brief', chat: 'ai.copilot', news: 'ai.news' };

export async function getAiUsage(ctx: AuthContext, kind: AiKind): Promise<AiUsage> {
  const dailyLimit = ctx.entitlements.find((e) => e.feature_key === dailyKey[kind])?.limit_value ?? 0;
  const monthlyLimit = ctx.entitlements.find((e) => e.feature_key === monthlyKey[kind])?.limit_value ?? 0;
  const feature = ctx.entitlements.some((e) => e.feature_key === monthlyKey[kind] && e.enabled);
  const supabase = await createClient();
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const [{ count: today }, { count: month }] = await Promise.all([
    supabase.from('ai_runs').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenant.id).eq('kind', kind).gte('created_at', dayStart),
    supabase.from('ai_runs').select('id', { count: 'exact', head: true }).eq('tenant_id', ctx.tenant.id).eq('kind', kind).gte('created_at', monthStart),
  ]);
  const usedToday = today || 0;
  const usedMonth = month || 0;
  return {
    allowed: feature && (dailyLimit === 0 || usedToday < dailyLimit) && (monthlyLimit === 0 || usedMonth < monthlyLimit),
    usedToday, dailyLimit, usedMonth, monthlyLimit, feature,
  };
}

export async function recordAiRun(ctx: AuthContext, kind: AiKind, model: string, tokens = 0) {
  const supabase = await createClient();
  await supabase.from('ai_runs').insert({ tenant_id: ctx.tenant.id, store_id: ctx.activeStore.id, kind, model, provider: model === 'local-rules' ? 'local' : 'deepseek', tokens, created_by: ctx.user.id });
}
