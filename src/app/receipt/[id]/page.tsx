import Link from 'next/link';
import { notFound } from 'next/navigation';
import { requireAuth } from '@/lib/auth';
import { createClient } from '@/lib/supabase/server';
import { fmtDateTime, lkr } from '@/lib/utils';
import { PrintButton } from '@/components/print-button';

export const dynamic = 'force-dynamic';

export default async function ReceiptPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ctx = await requireAuth();
  const supabase = await createClient();
  const { data: sale } = await supabase.from('sales').select('*, customer:customers(name,phone), store:stores(name,address,city,phone), sale_items(*), payments(*)').eq('id', id).eq('tenant_id', ctx.tenant.id).maybeSingle();
  if (!sale) notFound();
  const items = (sale.sale_items || []) as any[];
  const store = Array.isArray(sale.store) ? sale.store[0] : sale.store;
  const customer = Array.isArray(sale.customer) ? sale.customer[0] : sale.customer;
  const payments = (sale.payments || []) as any[];
  const settings = ((ctx.tenant as any).receipt_settings || {}) as any;
  const accent = settings.accent || '#1D1D1F';
  const width = settings.paper === '58mm' ? '58mm' : '80mm';
  const showLogo = settings.show_logo !== false && ctx.tenant.logo_url;
  const showCustomer = settings.show_customer !== false;
  const showTax = settings.show_tax !== false && Number(sale.tax) !== 0;
  const showAddress = settings.show_address !== false;
  const card = payments.find((p) => p.method === 'card');
  const methodLabel = card ? `${card.card_type || 'card'} · ${card.card_network || ''}` : sale.payment_method;
  return (
    <div className="min-h-dvh bg-[#F5F5F7] px-4 py-6">
      <div className="mx-auto" style={{ maxWidth: width }}>
        <div className="mb-3 flex items-center justify-between gap-2 no-print"><Link href="/app" className="text-xs font-semibold text-muted">← Back to app</Link><div className="flex gap-2">{customer?.phone ? <a href={`https://wa.me/${String(customer.phone).replace(/[^0-9]/g,'')}?text=${encodeURIComponent(`Hello ${customer.name}, here is your receipt ${sale.receipt_no} from ${ctx.tenant.name}: LKR ${Number(sale.total).toLocaleString()}. Thank you.`)}`} target="_blank" rel="noreferrer" className="btn-soft btn-sm">WhatsApp</a> : null}<PrintButton label="Print" /></div></div>
        <div className="print-page overflow-hidden rounded-[18px] border border-line bg-white shadow-soft">
          <div className="px-4 py-4 text-center" style={{ borderTop: `3px solid ${accent}` }}>
            {showLogo ? <img src={ctx.tenant.logo_url!} alt="" className="mx-auto mb-2 h-12 w-auto max-w-[140px] object-contain" /> : null}
            <div className="text-[15px] font-semibold tracking-[-.02em]">{ctx.tenant.name}</div>
            {showAddress ? <div className="mt-0.5 text-[9px] leading-relaxed text-muted">{store?.name || ctx.activeStore.name}<br />{store?.address || ctx.activeStore.address ? `${store?.address || ctx.activeStore.address}, ` : ''}{store?.city || ctx.activeStore.city || ''}<br />{store?.phone || ctx.tenant.phone || ''}</div> : null}
            {settings.header ? <div className="mt-2 text-[9px] italic text-muted">{settings.header}</div> : null}
          </div>
          <div className="mx-4 border-t border-dashed border-line" />
          <div className="px-4 py-3">
            <div className="flex justify-between text-[9px] text-muted"><span>{sale.receipt_no}</span><span>{fmtDateTime(sale.created_at)}</span></div>
            {showCustomer ? <div className="mt-1 flex justify-between text-[9px] text-muted"><span>{customer?.name || 'Walk-in customer'}</span><span className="uppercase">{methodLabel}</span></div> : null}
          </div>
          <div className="mx-4 border-t border-dashed border-line" />
          <div className="px-4 py-3">
            {items.map((i) => <div key={i.id} className="mb-2 flex justify-between gap-2 text-[10px]"><div><div className="font-medium">{i.name}</div><div className="text-[8px] text-muted">{i.qty} × {lkr(i.unit_price)}</div></div><div className="font-semibold">{lkr(i.line_total)}</div></div>)}
          </div>
          <div className="mx-4 border-t border-dashed border-line" />
          <div className="space-y-1 px-4 py-3 text-[10px]">
            <div className="flex justify-between text-muted"><span>Subtotal</span><span>{lkr(sale.subtotal)}</span></div>
            {Number(sale.discount) > 0 ? <div className="flex justify-between text-muted"><span>Discount</span><span>−{lkr(sale.discount)}</span></div> : null}
            {showTax ? <div className="flex justify-between text-muted"><span>Tax {((ctx.tenant as any).tax_number ? `· VAT ${(ctx.tenant as any).tax_number}` : '')}</span><span>{lkr(sale.tax)}</span></div> : null}
            <div className="flex justify-between border-t border-line pt-2 text-[15px] font-semibold"><span>Total</span><span>{lkr(sale.total)}</span></div>
            <div className="flex justify-between text-muted"><span>Paid</span><span>{lkr(sale.paid)}</span></div>
            {Number(sale.due) > 0 ? <div className="flex justify-between font-semibold text-[#B26A00]"><span>Credit due</span><span>{lkr(sale.due)}</span></div> : null}
            {payments.map((p) => <div key={p.id} className="flex justify-between text-[9px] text-muted"><span className="capitalize">{p.method}{p.method === 'card' ? ` · ${p.card_type || ''} ${p.card_network || ''}` : ''}</span><span>{lkr(p.amount)}</span></div>)}
          </div>
          <div className="mx-4 border-t border-dashed border-line" />
          <div className="px-4 py-4 text-center text-[8px] leading-relaxed text-muted">
            {settings.footer ? <div className="mb-2 text-[9px]">{settings.footer}</div> : null}
            <div>Thank you. Please come again.</div>
            <div className="mt-2 font-semibold" style={{ color: accent }}>Powered by Axiora SMART POS</div>
          </div>
        </div>
        <div className="mt-3 flex justify-center no-print"><Link href="/app/sell" className="text-xs font-semibold text-blue">Start another bill →</Link></div>
      </div>
    </div>
  );
}
