import Link from 'next/link';
import { ArrowRight, Check, CreditCard, X } from 'lucide-react';
import { requireAdmin } from '@/lib/auth';
import { adminDecideBilling } from '@/app/actions';
import { PLAN_META } from '@/lib/plans';
import { fmtDateTime, lkr } from '@/lib/utils';
import { Badge, Card, Flash, PageHeader, Stat } from '@/components/ui';

export const dynamic = 'force-dynamic';

export default async function AdminBilling({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const sp = await searchParams;
  const { supabase } = await requireAdmin();
  const { data: requests } = await supabase.from('billing_requests').select('*, tenant:tenants(name,plan,status,phone)').order('created_at', { ascending: false }).limit(100);
  const pending = (requests || []).filter((r: any) => r.status === 'pending');
  return (
    <div>
      <PageHeader kicker="Commercial" title="Plan requests" description="Approve a plan after payment is arranged. Approval sets the plan and activates the workspace." actions={<Link href="/admin/tenants" className="btn-soft btn-sm">Shops <ArrowRight size={13} /></Link>} />
      <Flash error={sp.error} message={sp.message} />
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        <Stat label="Pending" value={pending.length} hint="Need a decision" tone={pending.length ? 'warn' : 'good'} icon={<CreditCard size={15} />} />
        <Stat label="Requests" value={requests?.length || 0} hint="Latest 100" icon={<CreditCard size={15} />} />
        <Stat label="Requested MRR" value={lkr(pending.reduce((s: number, r: any) => s + Number(r.amount_lkr), 0), true)} hint="If all approved" tone="good" icon={<Check size={15} />} />
        <Stat label="Approved" value={(requests || []).filter((r: any) => r.status === 'approved').length} hint="Historical" icon={<Check size={15} />} />
      </div>
      <Card className="mt-3 p-0">
        <div className="border-b border-line px-4 py-3.5 text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Requests</div>
        <div className="divide-y divide-line">{(requests || []).map((r: any) => <div key={r.id} className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><span className="text-[12px] font-semibold">{r.tenant?.name || 'Shop'}</span><Badge tone={r.status === 'pending' ? 'amber' : r.status === 'approved' ? 'teal' : 'rose'}>{r.status}</Badge><span className="text-[10px] text-muted">{PLAN_META[r.plan as keyof typeof PLAN_META]?.name} · {lkr(r.amount_lkr)}</span></div><div className="mt-1 text-[10px] text-muted">{r.contact_name || 'No name'} · {r.contact_phone || 'No phone'} · {r.contact_email || 'No email'} · {fmtDateTime(r.created_at)}</div>{r.note ? <div className="mt-1 text-[10px] italic text-muted">“{r.note}”</div> : null}</div>{r.status === 'pending' ? <div className="flex flex-wrap items-end gap-2"><form action={adminDecideBilling} className="flex items-end gap-2"><input type="hidden" name="request_id" value={r.id} /><input type="hidden" name="decision" value="approved" /><input name="admin_note" className="input h-8 w-36 py-0 text-[10px]" placeholder="Payment note" /><button className="btn-primary btn-sm h-8"><Check size={13} /> Approve</button></form><form action={adminDecideBilling}><input type="hidden" name="request_id" value={r.id} /><input type="hidden" name="decision" value="rejected" /><button className="btn-soft btn-sm h-8 text-rose"><X size={13} /> Reject</button></form></div> : <div className="text-[10px] text-muted">{r.admin_note || '—'}</div>}</div>)}{!requests?.length ? <div className="p-10 text-center text-sm text-muted">No plan requests yet.</div> : null}</div>
      </Card>
      <div className="mt-3 rounded-[18px] border border-line bg-soft p-4 text-[10px] leading-relaxed text-muted"><span className="font-semibold text-ink">Payment is arranged outside the app.</span> Confirm the transfer, card terminal or LankaQR payment, then approve. The owner sees the active plan immediately. No card data is stored in Axiora.</div>
    </div>
  );
}
