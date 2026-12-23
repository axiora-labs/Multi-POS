'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, Check, ChevronDown, CreditCard, Loader2, Minus, Plus, Printer, ScanBarcode, Search, ShoppingBag, Split, Trash2, WifiOff, X } from 'lucide-react';
import type { Customer, Product } from '@/lib/types';
import type { SellSettings } from '@/lib/module-settings';
import { lkr } from '@/lib/utils';

type CartLine = Product & { qty: number };
type ReceiptItem = { name: string; qty: number; unit_price: number; line_total: number };
type LastSale = { sale: any; items: ReceiptItem[]; offline?: boolean };

const PAY_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'qr', label: 'LankaQR' },
  { value: 'credit', label: 'Credit' },
];

export function PosTerminal({ products, customers, storeId, storeName, cashierName, settings }: {
  products: Product[]; customers: Customer[]; storeId: string; storeName: string; cashierName: string; settings: SellSettings;
}) {
  const [cart, setCart] = useState<CartLine[]>([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [customerId, setCustomerId] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const methods = PAY_METHODS.filter((m) => settings.payment_methods.includes(m.value));
  const defaultSecondMethod = methods.find((m) => m.value !== 'credit')?.value || 'cash';
  const [method, setMethod] = useState(methods[0]?.value || 'cash');
  const [cardType, setCardType] = useState('debit');
  const [cardNetwork, setCardNetwork] = useState('visa');
  const [tendered, setTendered] = useState(0);
  const [split, setSplit] = useState(false);
  const [secondMethod, setSecondMethod] = useState(defaultSecondMethod);
  const [secondAmount, setSecondAmount] = useState(0);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lastSale, setLastSale] = useState<LastSale | null>(null);
  const [online, setOnline] = useState(true);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanError, setScanError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const scanControlsRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    setOnline(navigator.onLine);
    const on = () => setOnline(true); const off = () => setOnline(false);
    window.addEventListener('online', on); window.addEventListener('offline', off);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); };
  }, []);

  const categories = useMemo(() => ['All', ...Array.from(new Set(products.map((p) => p.category || 'General'))).sort()], [products]);
  const filtered = useMemo(() => products.filter((p) => (settings.show_out_of_stock || !p.track_stock || Number(p.stock || 0) > 0) && (category === 'All' || p.category === category) && (!search || p.name.toLowerCase().includes(search.toLowerCase()) || p.barcode === search || (p.sku || '').toLowerCase().includes(search.toLowerCase()))), [products, category, search, settings.show_out_of_stock]);
  const subtotal = cart.reduce((s, l) => s + Number(l.price) * l.qty, 0);
  const tax = cart.reduce((s, l) => s + Number(l.price) * l.qty * Number(l.tax_rate) / 100, 0);
  const total = Math.round((subtotal + tax) * 100) / 100;
  const selectedCustomer = customers.find((c) => c.id === customerId);
  const effectivePrimary = method === 'credit' ? 0 : (tendered > 0 ? Math.min(tendered, total) : total);
  const effectiveSecond = split ? Math.min(secondAmount, Math.max(0, total - effectivePrimary)) : 0;
  const paid = Math.min(total, effectivePrimary + effectiveSecond);
  const due = Math.max(0, Math.round((total - paid) * 100) / 100);

  function add(p: Product) {
    if (p.track_stock && Number(p.stock ?? 0) <= 0) return;
    setCart((prev) => {
      const found = prev.find((l) => l.id === p.id);
      if (found) {
        if (p.track_stock && found.qty >= Number(p.stock ?? 0)) return prev;
        return prev.map((l) => l.id === p.id ? { ...l, qty: l.qty + 1 } : l);
      }
      return [...prev, { ...p, qty: 1 }];
    });
    setSearch('');
  }
  function setQty(id: string, qty: number) {
    setCart((prev) => qty <= 0 ? prev.filter((l) => l.id !== id) : prev.map((l) => l.id === id ? { ...l, qty: l.track_stock ? Math.min(qty, Number(l.stock ?? qty)) : qty } : l));
  }
  function clear() { setCart([]); setCustomerId(''); setMethod('cash'); setTendered(0); setSplit(false); setSecondAmount(0); setNote(''); setError(''); }

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const hit = products.find((p) => p.barcode && p.barcode === search.trim()) || filtered[0];
    if (hit) add(hit);
  }

  async function startScan() {
    setScanError(''); setScanOpen(true);
    await new Promise((r) => setTimeout(r, 250));
    const video = videoRef.current;
    if (!video) { setScanError('Camera is not ready yet. Try again.'); return; }
    const Detector = (window as any).BarcodeDetector;
    try {
      if (Detector) {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        streamRef.current = stream;
        video.srcObject = stream; await video.play();
        const detector = new Detector({ formats: ['ean_13','ean_8','code_128','qr_code','upc_a'] });
        scanTimer.current = setInterval(async () => {
          try {
            const codes = await detector.detect(video);
            const raw = codes?.[0]?.rawValue;
            if (raw) {
              const hit = products.find((p) => p.barcode === raw);
              if (hit) { add(hit); stopScan(); }
              else setScanError(`Barcode ${raw} is not in your catalog.`);
            }
          } catch { /* keep scanning */ }
        }, 700);
      } else {
        // Safari, Firefox and some Android browsers do not expose BarcodeDetector.
        // ZXing reads the same camera stream in software.
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        const reader = new BrowserMultiFormatReader();
        const controls = await reader.decodeFromVideoDevice(undefined, video, (result) => {
          if (!result) return;
          const raw = result.getText();
          const hit = products.find((p) => p.barcode === raw);
          if (hit) { add(hit); stopScan(); }
          else setScanError(`Barcode ${raw} is not in your catalog.`);
        });
        scanControlsRef.current = controls;
      }
    } catch {
      setScanError('Camera permission was denied. You can still use the search box or a USB/Bluetooth scanner.');
    }
  }
  function stopScan() {
    if (scanTimer.current) clearInterval(scanTimer.current);
    scanTimer.current = null;
    scanControlsRef.current?.stop();
    scanControlsRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanOpen(false);
  }

  function openPay() {
    if (!cart.length) return;
    setCartOpen(false);
    setPayOpen(true);
    setTendered(total);
    setSecondAmount(0);
    setSplit(false);
    setError('');
  }

  async function completeSale() {
    if (due > 0 && !customerId && settings.require_customer_for_credit) { setError('Choose a customer before completing a credit bill.'); setPayOpen(false); return; }
    setBusy(true); setError('');
    const payload = {
      store_id: storeId,
      customer_id: customerId || null,
      idempotency_key: crypto.randomUUID(),
      items: cart.map((l) => ({ product_id: l.id, qty: l.qty, unit_price: l.price, tax_rate: l.tax_rate })),
      payments: [
        ...(effectivePrimary > 0 ? [{ method, amount: effectivePrimary, card_type: method === 'card' ? cardType : null, card_network: method === 'card' ? cardNetwork : null }] : []),
        ...(effectiveSecond > 0 ? [{ method: secondMethod, amount: effectiveSecond, card_type: secondMethod === 'card' ? cardType : null, card_network: secondMethod === 'card' ? cardNetwork : null }] : []),
        ...(method === 'credit' && due > 0 ? [{ method: 'credit', amount: 0 }] : []),
      ],
      discount: 0,
      note,
      channel: 'pos',
    };
    try {
      const res = await fetch('/api/sales', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not complete the sale.');
      setLastSale(data);
      setPayOpen(false);
      clear();
    } catch (e) {
      if (!navigator.onLine || (e instanceof TypeError)) {
        const offline = { ...payload, receipt_no: `OFF-${Date.now().toString().slice(-6)}`, total, items: cart.map((l) => ({ name: l.name, qty: l.qty, unit_price: l.price, line_total: l.price * l.qty })), created_at: new Date().toISOString() };
        const queue = JSON.parse(localStorage.getItem('ax_offline_sales_v1') || '[]');
        queue.push(payload);
        localStorage.setItem('ax_offline_sales_v1', JSON.stringify(queue));
        setLastSale({ sale: offline, items: offline.items, offline: true });
        setPayOpen(false);
        clear();
      } else {
        setError(e instanceof Error ? e.message : 'Could not complete the sale.');
      }
    } finally { setBusy(false); }
  }

  function printLast() {
    if (!lastSale) return;
    const w = window.open('', '_blank', 'width=380,height=700');
    if (!w) return;
    const items = lastSale.items.map((i) => `<tr><td>${i.name}</td><td style="text-align:right">${i.qty}</td><td style="text-align:right">${Number(i.line_total).toLocaleString()}</td></tr>`).join('');
    w.document.write(`<html><head><title>Receipt</title><style>body{font-family:ui-sans-serif,system-ui;font-size:12px;padding:12px;max-width:300px}h2{font-size:16px;margin:0}table{width:100%;border-collapse:collapse;margin-top:8px}td,th{padding:3px 0;border-bottom:1px dotted #ccc;font-size:11px}.total{font-size:16px;font-weight:700;margin-top:8px;display:flex;justify-content:space-between}.muted{color:#666;font-size:10px}</style></head><body><h2>${storeName}</h2><div class="muted">${lastSale.sale.receipt_no} · ${new Date(lastSale.sale.created_at || Date.now()).toLocaleString()}</div><table><thead><tr><th style="text-align:left">Item</th><th style="text-align:right">Qty</th><th style="text-align:right">LKR</th></tr></thead><tbody>${items}</tbody></table><div class="total"><span>Total</span><span>LKR ${Number(lastSale.sale.total).toLocaleString()}</span></div><div class="muted" style="margin-top:8px">Thank you. Powered by Axiora.</div><script>window.print()</script></body></html>`);
    w.document.close();
  }

  const cartPanel = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-line px-4 py-3"><div><div className="text-[10px] font-semibold uppercase tracking-[.12em] text-muted">Current bill</div><div className="text-[11px] text-muted">{cart.length} line{cart.length === 1 ? '' : 's'} · {storeName}</div></div><button onClick={clear} disabled={!cart.length} className="text-[10px] font-semibold text-muted hover:text-rose disabled:opacity-40">Clear</button></div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {cart.length === 0 ? <div className="flex h-full min-h-[180px] flex-col items-center justify-center px-6 text-center"><ShoppingBag size={22} className="text-muted" /><div className="mt-2 text-sm font-semibold">No items yet</div><div className="mt-1 text-[11px] text-muted">Scan a barcode or tap a product.</div></div> : cart.map((l) => (
          <div key={l.id} className="border-b border-line/70 px-4 py-3">
            <div className="flex items-start justify-between gap-2"><div className="min-w-0"><div className="truncate text-[12px] font-semibold">{l.name}</div><div className="text-[10px] text-muted">{l.unit} · {lkr(l.price)}</div></div><button onClick={() => setQty(l.id, 0)} className="text-muted hover:text-rose"><Trash2 size={13} /></button></div>
            <div className="mt-2 flex items-center justify-between"><div className="flex items-center gap-2"><button onClick={() => setQty(l.id, l.qty - 1)} className="flex h-6 w-6 items-center justify-center rounded-md border border-line"><Minus size={11} /></button><span className="w-6 text-center text-[12px] font-semibold">{l.qty}</span><button onClick={() => setQty(l.id, l.qty + 1)} disabled={Boolean(l.track_stock) && l.qty >= Number(l.stock ?? l.qty)} className="flex h-6 w-6 items-center justify-center rounded-md border border-line"><Plus size={11} /></button></div><div className="text-[12px] font-semibold">{lkr(l.price * l.qty)}</div></div>
          </div>
        ))}
      </div>
      <div className="border-t border-line bg-white p-4">
        <div className="flex justify-between text-[11px] text-muted"><span>Subtotal</span><span>{lkr(subtotal)}</span></div>
        <div className="mt-1 flex justify-between text-[11px] text-muted"><span>Tax</span><span>{lkr(tax)}</span></div>
        <div className="mt-2 flex justify-between text-[20px] font-semibold tracking-[-.04em]"><span>Total</span><span>{lkr(total)}</span></div>
        <button onClick={openPay} disabled={!cart.length} className="btn-primary mt-3 w-full disabled:opacity-40">Take payment <ChevronDown size={14} className="rotate-180" /></button>
      </div>
    </div>
  );

  return (
    <div className="grid gap-3 lg:grid-cols-[1fr_360px] xl:grid-cols-[1fr_400px]">
      <div className="min-w-0">
        <div className="card p-3 sm:p-4">
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <form onSubmit={onSearchSubmit} className="relative flex-1">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} className="input pl-9 pr-20" placeholder="Scan barcode or search products…" autoFocus />
              <button type="button" onClick={startScan} className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded-lg bg-ink px-2.5 py-2 text-[10px] font-semibold text-white"><Camera size={12} /> Scan</button>
            </form>
            <div className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-[10px] font-semibold ${online ? 'border-teal/20 bg-teal/5 text-teal' : 'border-amber/30 bg-amber/10 text-amber'}`}>{online ? <><span className="h-1.5 w-1.5 rounded-full bg-teal" /> Online</> : <><WifiOff size={12} /> Offline · bills queue</>}</div>
          </div>
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {categories.map((c) => <button key={c} onClick={() => setCategory(c)} className={`shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-semibold ${category === c ? 'border-ink bg-ink text-white' : 'border-line bg-white text-muted hover:border-ink/30'}`}>{c}</button>)}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
          {filtered.map((p) => {
            const stock = Number(p.stock || 0);
            const tracked = Boolean(p.track_stock);
            const kind = p.kind === 'service' ? 'Service' : p.kind === 'package' ? 'Package' : null;
            return (
              <button key={p.id} onClick={() => add(p)} disabled={tracked && stock <= 0} className="group card flex min-h-[104px] flex-col items-start p-3 text-left transition hover:-translate-y-0.5 hover:border-blue/40 disabled:cursor-not-allowed disabled:opacity-55">
                <div className="flex w-full items-start justify-between gap-1"><span className="rounded-md bg-paper px-1.5 py-1 text-[8px] font-semibold uppercase tracking-[.06em] text-muted">{p.category || 'General'}</span>{tracked ? <span className={`text-[9px] font-semibold ${stock <= 0 ? 'text-rose' : stock <= p.reorder_level ? 'text-amber' : 'text-muted'}`}>{stock <= 0 ? 'Out' : `${stock} ${p.unit}`}</span> : <span className="text-[8px] font-semibold uppercase tracking-[.05em] text-blue">{kind || 'Service'}</span>}</div>
                <div className="mt-2 line-clamp-2 text-[12px] font-semibold leading-snug">{p.name}</div>
                <div className="mt-auto flex w-full items-end justify-between pt-2"><span className="text-[12px] font-semibold text-ink">{lkr(p.price)}</span>{p.duration_minutes ? <span className="text-[9px] text-muted">{p.duration_minutes} min</span> : null}</div>
              </button>
            );
          })}
          {!filtered.length ? <div className="col-span-full py-16 text-center text-sm text-muted">No products match “{search}”.</div> : null}
        </div>
      </div>

      <aside className="hidden lg:block"><div className="card sticky top-20 h-[calc(100dvh-6.5rem)] overflow-hidden p-0">{cartPanel}</div></aside>

      {cart.length > 0 ? <button onClick={() => setCartOpen(true)} className="fixed bottom-[76px] left-3 right-3 z-30 flex items-center justify-between rounded-2xl bg-ink px-4 py-3 text-white shadow-2xl lg:hidden"><span className="text-xs font-semibold">{cart.reduce((s,l)=>s+l.qty,0)} items · {lkr(total)}</span><span className="rounded-lg bg-white px-3 py-1.5 text-[11px] font-semibold text-ink">View bill</span></button> : null}

      {cartOpen ? <div className="fixed inset-0 z-50 flex items-end bg-ink/40 lg:hidden" onClick={() => setCartOpen(false)}><div className="h-[82dvh] w-full overflow-hidden rounded-t-3xl bg-white" onClick={(e) => e.stopPropagation()}><div className="mx-auto my-2 h-1 w-10 rounded-full bg-line" />{cartPanel}</div></div> : null}

      {payOpen ? <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-0 sm:items-center sm:p-4" onClick={() => !busy && setPayOpen(false)}><div className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-5 sm:rounded-3xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between"><div><div className="kicker">Payment</div><div className="mt-0.5 text-2xl font-semibold tracking-[-.04em]">{lkr(total)}</div></div><button onClick={() => setPayOpen(false)} className="rounded-lg p-2 text-muted hover:bg-paper"><X size={18} /></button></div>
        {error ? <div className="mt-3 rounded-xl border border-rose/20 bg-rose/5 px-3 py-2 text-[11px] text-rose">{error}</div> : null}
        <div className="mt-4"><label className="label">Customer</label><select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="select"><option value="">Walk-in customer</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}</select>{selectedCustomer ? <div className="mt-1 text-[10px] text-muted">Credit limit {lkr(selectedCustomer.credit_limit)} · balance {lkr(selectedCustomer.balance || 0)}</div> : null}</div>
        <div className="mt-4"><label className="label">Method</label><div className="grid grid-cols-4 gap-1.5">{methods.map((m) => <button key={m.value} onClick={() => { setMethod(m.value); setTendered(m.value === 'credit' ? 0 : total); }} className={`rounded-xl border px-2 py-2.5 text-[10px] font-semibold ${method === m.value ? 'border-ink bg-ink text-white' : 'border-line bg-white text-muted'}`}>{m.label}</button>)}</div></div>
        {method === 'card' ? <div className="mt-3 grid grid-cols-2 gap-2"><div><label className="label">Card type</label><select name="card_type" value={cardType} onChange={(e)=>setCardType(e.target.value)} className="select"><option value="debit">Debit card</option><option value="credit">Credit card</option></select></div><div><label className="label">Network</label><select name="card_network" value={cardNetwork} onChange={(e)=>setCardNetwork(e.target.value)} className="select"><option value="visa">Visa</option><option value="mastercard">Mastercard</option><option value="amex">Amex</option><option value="other">Other</option></select></div></div> : null}
        {method !== 'credit' ? <div className="mt-4"><label className="label">Amount tendered</label><input type="number" min={0} step="0.01" value={tendered} onChange={(e) => setTendered(Number(e.target.value))} className="input text-lg font-semibold" /><div className="mt-1 flex gap-1.5">{['Exact', '5000', '10000'].map((x) => <button key={x} onClick={() => setTendered(x === 'Exact' ? total : Math.min(Number(x), total))} className="rounded-md bg-paper px-2 py-1 text-[10px] font-semibold text-muted">{x === 'Exact' ? 'Exact' : lkr(Number(x))}</button>)}</div></div> : <div className="mt-4 rounded-xl bg-amber/10 px-3 py-2 text-[11px] text-amber">Credit sale. The balance goes to the customer&apos;s naya potha.</div>}
        <div className="mt-3 flex items-center justify-between rounded-xl border border-line px-3 py-2.5"><div className="flex items-center gap-2 text-[11px] font-semibold"><Split size={13} /> Split payment</div><button onClick={() => setSplit(!split)} className={`relative h-6 w-10 rounded-full transition ${split ? 'bg-blue' : 'bg-line'}`}><span className={`absolute top-1 h-4 w-4 rounded-full bg-white transition ${split ? 'left-5' : 'left-1'}`} /></button></div>
        {split ? <div className="mt-2 grid grid-cols-[1fr_1fr] gap-2"><select value={secondMethod} onChange={(e) => setSecondMethod(e.target.value)} className="select">{methods.filter((m) => m.value !== 'credit').map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</select><input type="number" min={0} max={Math.max(0,total-effectivePrimary)} value={secondAmount} onChange={(e) => setSecondAmount(Number(e.target.value))} className="input" placeholder="Second amount" /></div> : null}
        <div className="mt-4 rounded-xl bg-paper p-3 text-[11px]"><div className="flex justify-between"><span className="text-muted">Paid</span><span className="font-semibold">{lkr(paid)}</span></div><div className="mt-1 flex justify-between"><span className="text-muted">Balance due</span><span className={`font-semibold ${due > 0 ? 'text-amber' : 'text-teal'}`}>{lkr(due)}</span></div></div>
        <div className="mt-3"><label className="label">Note (optional)</label><input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="Table, delivery, customer reference…" /></div>
        <button onClick={completeSale} disabled={busy} className="btn-primary mt-4 w-full">{busy ? <><Loader2 size={15} className="animate-spin" /> Completing…</> : <><Check size={15} /> Complete sale</>}</button>
        <div className="mt-2 text-center text-[9px] text-muted">{online ? 'Saved to Supabase with an idempotency key.' : 'Offline — the bill will queue and sync when the connection returns.'}</div>
      </div></div> : null}

      {scanOpen ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4"><div className="w-full max-w-md rounded-3xl bg-white p-4"><div className="flex items-center justify-between"><div className="text-sm font-semibold">Scan barcode</div><button onClick={stopScan} className="rounded-lg p-2 text-muted"><X size={18} /></button></div><div className="mt-3 overflow-hidden rounded-2xl bg-ink"><video ref={videoRef} className="h-64 w-full object-cover" muted playsInline /></div>{scanError ? <div className="mt-2 text-[11px] text-rose">{scanError}</div> : <div className="mt-2 text-[11px] text-muted">Point the camera at a barcode. The item is added automatically.</div>}</div></div> : null}

      {lastSale ? <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4"><div className="w-full max-w-sm rounded-3xl bg-white p-5">
        <div className="flex items-start justify-between"><div><div className="kicker">Sale complete</div><div className="mt-1 text-2xl font-semibold tracking-[-.04em]">{lkr(lastSale.sale.total)}</div><div className="mt-1 text-[11px] text-muted">{lastSale.offline ? 'Queued offline' : `Receipt ${lastSale.sale.receipt_no}`}</div></div><div className="rounded-full bg-teal/10 p-2 text-teal"><Check size={20} /></div></div>
        <div className="mt-4 max-h-56 overflow-y-auto rounded-xl bg-paper p-3 text-[11px]">
          {lastSale.items.map((i, idx) => <div key={idx} className="flex justify-between border-b border-line/60 py-1.5 last:border-0"><span>{i.name} × {i.qty}</span><span className="font-semibold">{lkr(i.line_total)}</span></div>)}
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2"><button onClick={printLast} className="btn-soft"><Printer size={14} /> Print</button><button onClick={() => setLastSale(null)} className="btn-primary">New bill</button></div>
      </div></div> : null}
    </div>
  );
}
