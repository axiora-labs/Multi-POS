import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Ban, CheckCheck, CreditCard, Plus, ReceiptText, Search, Trash2, Users } from 'lucide-react';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { addOrderItem, cancelTableOrder, openTable, payTableBill, removeDiningTable, setKitchenStatus } from '@/app/actions-tables';
import { billTotal, CHARGE_METHODS } from '@/lib/charge';
import { lkr, num } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader } from '@/components/ui';
import { AutoRefresh } from '@/components/auto-refresh';

export const dynamic = 'force-dynamic';

const KITCHEN_BADGE: Record<string, { label: string; tone: 'default' | 'blue' | 'teal' | 'amber' | 'rose' }> = {
  new: { label: 'Sent', tone: 'blue' },
  preparing: { label: 'Cooking', tone: 'amber' },
  ready: { label: 'Ready', tone: 'teal' },
  served: { label: 'Served', tone: 'default' },
  void: { label: 'Void', tone: 'rose' },
};

export default async function TablePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ q?: string; cat?: string; error?: string; message?: string; receipt?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const { data: table } = await supabase.from('dining_tables').select('*').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!table) notFound();
  const [{ data: order }, { data: menu }, { data: customers }] = await Promise.all([
    supabase.from('table_orders').select('*, table_order_items(*)').eq('table_id', id).eq('status', 'open').maybeSingle(),
    supabase.from('products').select('id,name,price,category,tax_rate').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name'),
    supabase.from('customers').select('id,name,phone').eq('tenant_id', ctx.tenant.id).eq('is_active', true).order('name').limit(500),
  ]);
  const back = `/app/tables/${id}`;
  const inclusive = (ctx.tenant as any).tax_mode === 'inclusive';

  if (!order) {
    return (
      <div>
        <Link href="/app/tables" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Floor</Link>
        <PageHeader kicker={table.area || 'Table'} title={table.name} description={`${table.seats} seats · free`} />
        <Flash error={sp.error} message={sp.message} />
        {sp.receipt ? <div className="mb-4 text-sm"><Link href={`/receipt/${sp.receipt}`} className="inline-flex items-center gap-1 font-semibold text-blue"><ReceiptText size={14} /> Open last receipt</Link></div> : null}
        <Card className="max-w-md">
          <form action={openTable} className="flex items-end gap-2">
            <input type="hidden" name="table_id" value={id} />
            <div className="flex-1"><label className="label">Guests</label><input name="guests" type="number" min="1" max={99} defaultValue={Math.min(2, table.seats)} className="input" /></div>
            <button className="btn-primary"><Users size={14} /> Seat guests</button>
          </form>
        </Card>
        {ctx.role !== 'cashier' ? <form action={removeDiningTable} className="mt-6"><input type="hidden" name="table_id" value={id} /><input type="hidden" name="back" value="/app/tables" /><button className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose"><Trash2 size={12} /> Remove this table</button></form> : null}
      </div>
    );
  }

  const items = ((order as any).table_order_items || []).sort((a: any, b: any) => a.created_at.localeCompare(b.created_at)) as any[];
  const live = items.filter((i) => i.kitchen_status !== 'void');
  const unpaid = live.filter((i) => !i.sale_id);
  const paidGroups = new Map<string, any[]>();
  for (const i of live.filter((x) => x.sale_id)) paidGroups.set(i.sale_id, [...(paidGroups.get(i.sale_id) || []), i]);
  const due = billTotal(unpaid.map((i) => ({ product_id: i.product_id, qty: Number(i.qty), unit_price: Number(i.unit_price), tax_rate: Number(i.tax_rate) })), inclusive);
  const subtotal = unpaid.reduce((s, i) => s + Number(i.qty) * Number(i.unit_price), 0);

  const categories = [...new Set((menu || []).map((p: any) => p.category || 'General'))].sort();
  const q = (sp.q || '').toLowerCase();
  const shown = (menu || []).filter((p: any) => (!sp.cat || (p.category || 'General') === sp.cat) && (!q || p.name.toLowerCase().includes(q)));
  const menuHref = (cat?: string) => `${back}${cat ? `?cat=${encodeURIComponent(cat)}` : ''}`;
  const minutesOpen = Math.max(0, Math.floor((Date.now() - new Date(order.opened_at).getTime()) / 60000));

  return (
    <div>
      <AutoRefresh seconds={20} />
      <Link href="/app/tables" className="mb-3 inline-flex items-center gap-1 text-xs font-semibold text-muted"><ArrowLeft size={13} /> Floor</Link>
      <PageHeader kicker={table.area || 'Table'} title={table.name} description={`${order.guests} guest${order.guests === 1 ? '' : 's'} · open ${minutesOpen} min · ${live.length} item${live.length === 1 ? '' : 's'}`} />
      <Flash error={sp.error} message={sp.message} />
      {sp.receipt ? <div className="-mt-2 mb-4 text-sm"><Link href={`/receipt/${sp.receipt}`} className="inline-flex items-center gap-1 font-semibold text-blue"><ReceiptText size={14} /> Print receipt</Link></div> : null}

      <div className="grid gap-3 lg:grid-cols-[1.1fr_.9fr]">
        {/* Menu */}
        <Card className="p-0">
          <div className="border-b border-line p-3">
            <form action={back} className="flex gap-2">{sp.cat ? <input type="hidden" name="cat" value={sp.cat} /> : null}<div className="relative flex-1"><Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input name="q" defaultValue={sp.q || ''} className="input pl-9" placeholder="Search the menu" /></div><button className="btn-soft btn-sm">Find</button></form>
            <div className="mt-2 flex flex-wrap gap-1.5"><Link href={menuHref()} className={`pill ${!sp.cat ? 'border-ink bg-ink text-white' : ''}`}>All</Link>{categories.map((c) => <Link key={c} href={menuHref(c)} className={`pill ${sp.cat === c ? 'border-ink bg-ink text-white' : ''}`}>{c}</Link>)}</div>
          </div>
          <div className="grid max-h-[460px] grid-cols-2 gap-2 overflow-y-auto p-3 sm:grid-cols-3">
            {shown.map((p: any) => <form key={p.id} action={addOrderItem}>
              <input type="hidden" name="order_id" value={order.id} /><input type="hidden" name="product_id" value={p.id} /><input type="hidden" name="qty" value="1" /><input type="hidden" name="back" value={`${back}${sp.cat ? `?cat=${encodeURIComponent(sp.cat)}` : ''}`} />
              <button className="flex h-full w-full flex-col justify-between rounded-xl border border-line bg-white p-2.5 text-left transition hover:border-blue/50 hover:bg-blue/5"><span className="text-[12px] font-semibold leading-tight">{p.name}</span><span className="mt-1.5 flex items-center justify-between text-[11px] text-muted">{lkr(p.price)}<Plus size={13} className="text-blue" /></span></button>
            </form>)}
            {!shown.length ? <div className="col-span-full py-8 text-center text-xs text-muted">No menu items match.</div> : null}
          </div>
          <form action={addOrderItem} className="grid gap-2 border-t border-line p-3 sm:grid-cols-[1fr_70px_1fr_auto]">
            <input type="hidden" name="order_id" value={order.id} /><input type="hidden" name="back" value={back} />
            <select name="product_id" className="select" required defaultValue=""><option value="" disabled>Item with a note…</option>{(menu || []).map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
            <input name="qty" type="number" min="1" max="999" defaultValue="1" className="input" aria-label="Quantity" />
            <input name="note" className="input" placeholder="No chilli, extra ice…" />
            <button className="btn-soft btn-sm">Add</button>
          </form>
        </Card>

        {/* Order + bill */}
        <div className="space-y-3">
          <Card className="p-0">
            <div className="flex items-center justify-between border-b border-line px-4 py-3"><div className="text-sm font-semibold">Order</div>{live.some((i) => i.kitchen_status === 'ready') ? <form action={setKitchenStatus}><input type="hidden" name="back" value={back} /><input type="hidden" name="table_id" value={id} /><input type="hidden" name="status" value="served" />{live.filter((i) => i.kitchen_status === 'ready').map((i) => <input key={i.id} type="hidden" name="item_id" value={i.id} />)}<button className="btn-soft btn-sm"><CheckCheck size={13} /> Serve all ready</button></form> : null}</div>
            <div className="divide-y divide-line/70">
              {items.map((i) => {
                const b = KITCHEN_BADGE[i.kitchen_status] || KITCHEN_BADGE.new;
                return <div key={i.id} className={`flex items-center justify-between gap-2 px-4 py-2.5 ${i.kitchen_status === 'void' ? 'opacity-40' : ''}`}>
                  <div className="min-w-0"><div className={`truncate text-[12px] font-semibold ${i.kitchen_status === 'void' ? 'line-through' : ''}`}>{num(i.qty, Number(i.qty) % 1 ? 2 : 0)} × {i.name}</div>{i.note ? <div className="truncate text-[10px] text-amber">{i.note}</div> : null}</div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="text-[12px]">{lkr(Number(i.qty) * Number(i.unit_price))}</span>
                    {i.sale_id ? <Badge tone="teal">Paid</Badge> : <Badge tone={b.tone}>{b.label}</Badge>}
                    {i.kitchen_status === 'ready' ? <form action={setKitchenStatus}><input type="hidden" name="back" value={back} /><input type="hidden" name="table_id" value={id} /><input type="hidden" name="status" value="served" /><input type="hidden" name="item_id" value={i.id} /><button title="Mark served" className="text-teal"><CheckCheck size={14} /></button></form> : null}
                    {!i.sale_id && i.kitchen_status !== 'void' ? <form action={setKitchenStatus}><input type="hidden" name="back" value={back} /><input type="hidden" name="table_id" value={id} /><input type="hidden" name="status" value="void" /><input type="hidden" name="item_id" value={i.id} /><button title="Void (remove from bill)" className="text-rose"><Ban size={13} /></button></form> : null}
                  </div>
                </div>;
              })}
              {!items.length ? <div className="px-4 py-8 text-center text-xs text-muted">Tap menu items to send them to the kitchen.</div> : null}
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-2 text-sm font-semibold"><CreditCard size={15} className="text-blue" /> Bill</div>
            {unpaid.length ? <form action={payTableBill} className="mt-3 space-y-3">
              <input type="hidden" name="order_id" value={order.id} />
              <div className="rounded-xl border border-line">
                <div className="border-b border-line px-3 py-2 text-[10px] text-muted">To split, untick what this person is not paying for, then press “Pay ticked items”.</div>
                {unpaid.map((i) => <label key={i.id} className="flex items-center justify-between gap-2 px-3 py-1.5 text-[12px]"><span className="flex items-center gap-2"><input type="checkbox" name="item_id" value={i.id} defaultChecked className="h-4 w-4" /> {num(i.qty, Number(i.qty) % 1 ? 2 : 0)} × {i.name}</span><span>{lkr(Number(i.qty) * Number(i.unit_price))}</span></label>)}
              </div>
              <div className="space-y-1 text-[12px]">
                <div className="flex justify-between text-muted"><span>Subtotal</span><span>{lkr(subtotal)}</span></div>
                <div className="flex justify-between text-muted"><span>Tax {inclusive ? '(included)' : ''}</span><span>{inclusive ? '—' : lkr(due - subtotal)}</span></div>
                <div className="flex justify-between text-base font-semibold"><span>Whole bill</span><span>{lkr(due)}</span></div>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <div><label className="label">Payment</label><select name="method" className="select" defaultValue="cash">{CHARGE_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select></div>
                <div><label className="label">Customer</label><select name="customer_id" className="select" defaultValue=""><option value="">Walk-in</option>{(customers || []).map((c: any) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}</select></div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button name="scope" value="all" className="btn-primary">Pay whole bill · {lkr(due)}</button>
                <button name="scope" value="selected" className="btn-soft">Pay ticked items</button>
              </div>
            </form> : <div className="mt-3 text-sm text-muted">{live.length ? 'Everything is paid.' : 'Nothing ordered yet.'}</div>}

            {paidGroups.size ? <div className="mt-4 border-t border-line pt-3">
              <div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Paid so far</div>
              {[...paidGroups.entries()].map(([saleId, list], n) => <div key={saleId} className="mt-1.5 flex items-center justify-between text-[12px]"><span>Payment {n + 1} · {list.length} item{list.length === 1 ? '' : 's'}</span><Link href={`/receipt/${saleId}`} className="font-semibold text-blue">Receipt</Link></div>)}
            </div> : null}

            {!unpaid.length ? <form action={cancelTableOrder} className="mt-4 border-t border-line pt-3"><input type="hidden" name="order_id" value={order.id} /><button className="btn-soft w-full">{paidGroups.size ? 'Close table' : 'Cancel and free the table'}</button></form> : null}
          </Card>
        </div>
      </div>
    </div>
  );
}
