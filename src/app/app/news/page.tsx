import { requireAuth, can } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { PageHeader } from '@/components/ui';
import { NewsReader } from '@/components/news-reader';

export const dynamic = 'force-dynamic';

export default async function NewsPage() {
  const ctx = await requireAuth();
  const supabase = await createClient();
  const { data: posts } = await supabase.from('news_posts').select('*').eq('status', 'published').order('published_at', { ascending: false });
  return (
    <div>
      <PageHeader kicker="Context, not noise" title="Business news" description="Read in English, Sinhala or Tamil. Ask Axiora what each story means for your shop." />
      <NewsReader posts={(posts || []) as any} enabled={can(ctx, 'ai.news')} />
    </div>
  );
}
