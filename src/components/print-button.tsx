'use client';
import { Printer } from 'lucide-react';
export function PrintButton({ label = 'Print' }: { label?: string }) {
  return <button onClick={() => window.print()} className="btn-primary no-print"><Printer size={14} /> {label}</button>;
}
