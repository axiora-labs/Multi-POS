import Link from 'next/link';
import { ChefHat, Clock, Plus, Users, UtensilsCrossed } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { addDiningTable } from '@/app/actions-tables';
import { lkr, num } from '@/lib/utils';
import { Card, Flash, PageHeader, Stat } from '@/components/ui';
import { AutoRefresh } from '@/components/auto-refresh';

export const dynamic = 'force-dynamic';

function minutesSince(iso: string) {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}

export default async function TablesPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const sp = await searchParams;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const [{ data: tables }, { data: orders }] = await Promise.all([
    supabase.from('dining_tables').select('*').eq('store_id', ctx.activeStore.id).eq('is_active', true).order('area', { nullsFirst: true }).order('name'),
    supabase.from('table_orders').select('id,table_id,guests,opened_at,table_order_items(qty,unit_price,kitchen_status,sale_id)').eq('store_id', ctx.activeStore.id).eq('status', 'open'),
  ]);
  const byTable = new Map((orders || []).map((o: any) => [o.table_id, o]));
  const areas = new Map<string, any[]>();
  for (const t of tables || []) areas.set(t.area || 'Main floor', [...(areas.get(t.area || 'Main floor') || []), t]);
  // Natural sort so "T2" comes before "T10".
  for (const list of areas.values()) list.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const openCount = orders?.length || 0;
  const guests = (orders || []).reduce((s: number, o: any) => s + Number(o.guests), 0);
  const openValue = (orders || []).reduce((s: number, o: any) => s + (o.table_order_items || []).filter((i: any) => i.kitchen_status !== 'void' && !i.sale_id).reduce((x: number, i: any) => x + Number(i.qty) * Number(i.unit_price), 0), 0);
  const readyCount = (orders || []).reduce((s: number, o: any) => s + (o.table_order_items || []).filter((i: any) => i.kitchen_status === 'ready').length, 0);

  return (
    <div>
      <AutoRefresh seconds={20} />
      <PageHeader kicker="Tables" title="Floor" description={`Tap a table to open a bill, add orders and take payment. ${ctx.activeStore.name}.`} actions={<Link href="/app/kitchen" className="btn-soft btn-sm"><ChefHat size={14} /> Kitchen screen</Link>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Occupied" value={`${num(openCount)} / ${num(tables?.length)}`} hint="Tables with an open bill" icon={<UtensilsCrossed size={15} />} />
        <Stat label="Guests seated" value={num(guests)} icon={<Users size={15} />} />
        <Stat label="Open bills" value={lkr(openValue, true)} hint="Before tax" icon={<Clock size={15} />} />
        <Stat label="Ready to serve" value={num(readyCount)} hint="Waiting at the pass" tone={readyCount ? 'warn' : 'good'} icon={<ChefHat size={15} />} />
      </div>

      {[...areas.entries()].map(([area, list]) => <div key={area} className="mt-4">
        <div className="mb-2 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">{area}</div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {list.map((t: any) => {
            const o: any = byTable.get(t.id);
            const items = (o?.table_order_items || []).filter((i: any) => i.kitchen_status !== 'void');
            const due = items.filter((i: any) => !i.sale_id).reduce((s: number, i: any) => s + Number(i.qty) * Number(i.unit_price), 0);
            const ready = items.filter((i: any) => i.kitchen_status === 'ready').length;
            const cooking = items.filter((i: any) => i.kitchen_status === 'new' || i.kitchen_status === 'preparing').length;
            return <Link key={t.id} href={`/app/tables/${t.id}`} className={`block rounded-2xl border p-3.5 transition hover:-translate-y-0.5 hover:shadow-md ${o ? 'border-blue/40 bg-blue/5' : 'border-line bg-white'}`}>
              <div className="flex items-start justify-between"><div className="text-lg font-semibold tracking-[-.02em]">{t.name}</div><span className="text-[10px] text-muted">{t.seats} seats</span></div>
              {o ? <>
                <div className="mt-2 text-sm font-semibold">{lkr(due)}</div>
                <div className="mt-0.5 text-[10px] text-muted">{o.guests} guest{o.guests === 1 ? '' : 's'} · {minutesSince(o.opened_at)} min</div>
                <div className="mt-2 flex flex-wrap gap-1">{ready ? <span className="pill-amber">{ready} ready</span> : null}{cooking ? <span className="pill">{cooking} cooking</span> : null}{!items.length ? <span className="pill">No orders yet</span> : null}</div>
              </> : <div className="mt-6 text-[11px] font-medium text-teal">Free</div>}
            </Link>;
          })}
        </div>
      </div>)}

      {!tables?.length ? <div className="empty mt-4"><div className="text-sm font-semibold">No tables yet</div><p className="mt-1 text-sm text-muted">Add your tables below. You can add several at once, e.g. “T1, T2, T3”.</p></div> : null}

      {ctx.role !== 'cashier' ? <Card className="mt-4">
        <div className="flex items-center gap-2 text-sm font-semibold"><Plus size={16} className="text-blue" /> Add tables</div>
        <form action={addDiningTable} className="mt-3 grid gap-3 sm:grid-cols-4">
          <input type="hidden" name="back" value="/app/tables" />
          <div className="sm:col-span-2"><label className="label">Name(s) *</label><input name="name" className="input" placeholder="T1, T2, T3 or Garden 1" required /></div>
          <div><label className="label">Area</label><input name="area" className="input" placeholder="Main floor, Garden, Upstairs" /></div>
          <div><label className="label">Seats</label><input name="seats" type="number" min="1" defaultValue="4" className="input" /></div>
          <div className="sm:col-span-4"><button className="btn-primary">Add</button></div>
        </form>
      </Card> : null}
    </div>
  );
}
