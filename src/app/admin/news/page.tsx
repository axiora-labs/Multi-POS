import { Newspaper, Plus } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { createNews, toggleNews, deleteNews } from '@/app/actions';
import { fmtDate } from '@/lib/utils';
import { Badge, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function AdminNews({ searchParams }: { searchParams: Promise<{ error?: string; message?: string; add?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data: posts } = await supabase.from('news_posts').select('*').order('created_at', { ascending: false });
  return (
    <div>
      <PageHeader kicker="Content" title="Newsroom" description="Curate the stories that appear in every tenant's news feed." actions={<a href="/admin/news?add=1#new-story" className="btn-primary btn-sm"><Plus size={14} /> New story</a>} />
      {sp.error ? <div className="mb-3 rounded-xl border border-rose/20 bg-rose/5 px-4 py-3 text-sm text-rose">{sp.error}</div> : null}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <Stat label="Stories" value={posts?.length || 0} hint="All time" />
        <Stat label="Published" value={(posts||[]).filter((p:any)=>p.status==='published').length} hint="Live in shops" tone="good" />
        <Stat label="Drafts" value={(posts||[]).filter((p:any)=>p.status!=='published').length} hint="Waiting for review" tone="warn" />
      </div>
      <div className="mt-3 table-wrap rounded-2xl border border-line bg-white"><table className="table"><thead><tr><th>Story</th><th>Category</th><th>Status</th><th>Published</th><th></th></tr></thead><tbody>{(posts||[]).map((p:any)=><tr key={p.id}><td><div className="max-w-[420px] font-semibold">{p.title}</div><div className="max-w-[420px] truncate text-[10px] text-muted">{p.summary}</div></td><td className="text-[11px]">{p.category}</td><td><Badge tone={p.status==='published'?'teal':'amber'}>{p.status}</Badge></td><td className="text-[11px] text-muted">{fmtDate(p.published_at)}</td><td className="text-right"><div className="flex justify-end gap-2"><form action={toggleNews}><input type="hidden" name="post_id" value={p.id} /><input type="hidden" name="publish" value={p.status==='published'?'false':'true'} /><button className="text-[10px] font-semibold text-blue">{p.status==='published'?'Unpublish':'Publish'}</button></form><form action={deleteNews}><input type="hidden" name="post_id" value={p.id} /><button className="text-[10px] font-semibold text-rose">Delete</button></form></div></td></tr>)}</tbody></table></div>
      <details id="new-story" open={sp.add === '1'} className="card mt-3 scroll-mt-24 p-0"><summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-4 text-sm font-semibold"><Newspaper size={16} className="text-blue" /> Write a story</summary><form action={createNews} className="grid gap-3 border-t border-line p-4 sm:grid-cols-2"><div className="sm:col-span-2"><label className="label">Headline *</label><input name="title" className="input" required /></div><div><label className="label">Category</label><input name="category" className="input" defaultValue="Business" /></div><div><label className="label">Source name</label><input name="source_name" className="input" /></div><div className="sm:col-span-2"><label className="label">Summary (English)</label><textarea name="summary" className="input min-h-20" /></div><div className="sm:col-span-2"><label className="label">Body (English)</label><textarea name="body" className="input min-h-32" /></div><div><label className="label">Title (Sinhala)</label><input name="title_si" className="input" /></div><div><label className="label">Title (Tamil)</label><input name="title_ta" className="input" /></div><div><label className="label">Summary (Sinhala)</label><textarea name="summary_si" className="input min-h-20" /></div><div><label className="label">Summary (Tamil)</label><textarea name="summary_ta" className="input min-h-20" /></div><div><label className="label">Body (Sinhala)</label><textarea name="body_si" className="input min-h-24" /></div><div><label className="label">Body (Tamil)</label><textarea name="body_ta" className="input min-h-24" /></div><div><label className="label">Source URL</label><input name="source_url" type="url" className="input" /></div><div><label className="label">Status</label><select name="status" className="select"><option value="draft">Draft</option><option value="published">Published</option></select></div><div className="sm:col-span-2"><button className="btn-primary">Save story</button></div></form></details>
    </div>
  );
}
