import Link from 'next/link';
import { ChefHat, Flame, UtensilsCrossed } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { setKitchenStatus } from '@/app/actions-tables';
import { num } from '@/lib/utils';
import { Flash, PageHeader } from '@/components/ui';
import { AutoRefresh } from '@/components/auto-refresh';

export const dynamic = 'force-dynamic';

const COLUMNS = [
  { key: 'new', title: 'New', next: 'preparing', action: 'Start cooking', tone: 'border-blue/40' },
  { key: 'preparing', title: 'Cooking', next: 'ready', action: 'Ready', tone: 'border-amber/50' },
  { key: 'ready', title: 'Ready at the pass', next: 'served', action: 'Served', tone: 'border-teal/50' },
] as const;

function ago(iso: string) {
  const m = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 1 ? 'now' : `${m} min`;
}

export default async function KitchenPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const { data: orders } = await supabase.from('table_orders')
    .select('id,opened_at,table:dining_tables(name,area),table_order_items(id,name,qty,note,kitchen_status,created_at,updated_at)')
    .eq('store_id', ctx.activeStore.id).eq('status', 'open');

  // One ticket per table per column, oldest first so the kitchen works in order.
  type Ticket = { orderId: string; table: string; oldest: string; items: any[] };
  const columns = new Map<string, Ticket[]>(COLUMNS.map((c) => [c.key, []]));
  for (const o of orders || []) {
    const table: any = Array.isArray((o as any).table) ? (o as any).table[0] : (o as any).table;
    for (const c of COLUMNS) {
      const items = ((o as any).table_order_items || []).filter((i: any) => i.kitchen_status === c.key).sort((a: any, b: any) => a.created_at.localeCompare(b.created_at));
      if (items.length) columns.get(c.key)!.push({ orderId: o.id, table: table?.name || 'Table', oldest: items[0].created_at, items });
    }
  }
  for (const list of columns.values()) list.sort((a, b) => a.oldest.localeCompare(b.oldest));
  const back = '/app/kitchen';

  return (
    <div>
      <AutoRefresh seconds={10} />
      <PageHeader kicker="Kitchen" title="Kitchen screen" description="New orders appear here automatically every few seconds. Tap to move a ticket along." actions={<Link href="/app/tables" className="btn-soft btn-sm"><UtensilsCrossed size={14} /> Floor</Link>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid gap-3 lg:grid-cols-3">
        {COLUMNS.map((c) => {
          const tickets = columns.get(c.key)!;
          return <div key={c.key} className="rounded-2xl bg-paper/60 p-2.5">
            <div className="mb-2 flex items-center justify-between px-1.5 text-[11px] font-semibold uppercase tracking-[.1em] text-muted"><span className="flex items-center gap-1.5">{c.key === 'preparing' ? <Flame size={13} /> : <ChefHat size={13} />}{c.title}</span><span>{tickets.reduce((s, t) => s + t.items.length, 0)}</span></div>
            <div className="space-y-2">
              {tickets.map((t) => {
                const waited = Math.floor((Date.now() - new Date(t.oldest).getTime()) / 60000);
                return <div key={`${t.orderId}-${c.key}`} className={`rounded-xl border-2 bg-white p-3 ${waited >= 20 && c.key !== 'ready' ? 'border-rose/60' : c.tone}`}>
                  <div className="flex items-center justify-between"><div className="text-base font-semibold">{t.table}</div><span className={`text-[11px] font-semibold ${waited >= 20 && c.key !== 'ready' ? 'text-rose' : 'text-muted'}`}>{ago(t.oldest)}</span></div>
                  <ul className="mt-2 space-y-1">{t.items.map((i) => <li key={i.id} className="text-[13px]"><span className="font-semibold">{num(i.qty, Number(i.qty) % 1 ? 2 : 0)} ×</span> {i.name}{i.note ? <div className="ml-5 text-[11px] font-medium text-amber">{i.note}</div> : null}</li>)}</ul>
                  <form action={setKitchenStatus} className="mt-3">
                    <input type="hidden" name="back" value={back} /><input type="hidden" name="status" value={c.next} />
                    {t.items.map((i) => <input key={i.id} type="hidden" name="item_id" value={i.id} />)}
                    <button className={c.key === 'preparing' ? 'btn-primary w-full' : 'btn-soft w-full'}>{c.action}</button>
                  </form>
                </div>;
              })}
              {!tickets.length ? <div className="rounded-xl border border-dashed border-line py-8 text-center text-xs text-muted">Nothing here</div> : null}
            </div>
          </div>;
        })}
      </div>
    </div>
  );
}
