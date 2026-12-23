'use client';
import { useEffect, useState } from 'react';
import { CloudOff, RefreshCw } from 'lucide-react';

export function OfflineSync() {
  const [pending, setPending] = useState(0);
  const [online, setOnline] = useState(true);
  const [syncing, setSyncing] = useState(false);

  async function sync() {
    const queue = JSON.parse(localStorage.getItem('ax_offline_sales_v1') || '[]');
    if (!queue.length) { setPending(0); return; }
    setSyncing(true);
    const remaining: any[] = [];
    for (const sale of queue) {
      try {
        const res = await fetch('/api/sales', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(sale) });
        if (!res.ok && res.status >= 500) remaining.push(sale);
      } catch { remaining.push(sale); }
    }
    localStorage.setItem('ax_offline_sales_v1', JSON.stringify(remaining));
    setPending(remaining.length);
    setSyncing(false);
  }

  useEffect(() => {
    const read = () => setPending(JSON.parse(localStorage.getItem('ax_offline_sales_v1') || '[]').length);
    const on = () => { setOnline(true); sync(); };
    const off = () => setOnline(false);
    read(); setOnline(navigator.onLine);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    const timer = setInterval(read, 5000);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); clearInterval(timer); };
  }, []);

  if (pending === 0 && online) return null;
  return (
    <div className={`fixed left-3 top-16 z-40 flex items-center gap-2 rounded-full border px-3 py-2 text-[10px] font-semibold shadow-soft lg:left-[264px] ${online ? 'border-amber/30 bg-white text-amber' : 'border-rose/30 bg-white text-rose'}`}>
      {online ? <RefreshCw size={12} className={syncing ? 'animate-spin' : ''} /> : <CloudOff size={12} />}
      {online ? `${pending} bill${pending === 1 ? '' : 's'} syncing` : `Offline${pending ? ` · ${pending} queued` : ''}`}
      {online && pending ? <button onClick={sync} className="underline underline-offset-2">Sync now</button> : null}
    </div>
  );
}
