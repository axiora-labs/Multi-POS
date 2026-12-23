'use client';
import { useTransition } from 'react';
import { Store } from 'lucide-react';
import { setActiveStore } from '@/app/actions';

export function StoreSwitcher({ stores, activeStoreId, compact = false }: { stores: { id: string; name: string }[]; activeStoreId: string; compact?: boolean }) {
  const [pending, startTransition] = useTransition();
  return (
    <form action={(fd) => startTransition(() => setActiveStore(fd))} className={compact ? 'relative' : 'relative mt-2'}>
      <Store size={12} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
      <select name="store_id" defaultValue={activeStoreId} onChange={(e) => e.currentTarget.form?.requestSubmit()} disabled={pending} className={`appearance-none rounded-full border border-line bg-soft pl-7 pr-7 font-medium text-ink outline-none disabled:opacity-60 ${compact ? 'h-7 max-w-[150px] text-[10px]' : 'h-8 w-full text-[10px]'}`}>
        {stores.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[8px] text-muted">▼</span>
    </form>
  );
}
