'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { X } from 'lucide-react';

/**
 * A button that opens its children (usually a form) in a popup.
 * Links can open it too, by adding ?<openParam>=1 to the page URL.
 */
export function FormDialog({ trigger, title, hint, openParam, triggerClass = 'btn-primary btn-sm', children }: { trigger: ReactNode; triggerClass?: string; title: ReactNode; hint?: string; openParam: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const requested = useSearchParams().get(openParam) === '1';

  useEffect(() => {
    if (requested && !ref.current?.open) ref.current?.showModal();
  }, [requested]);

  // Drop the parameter on close so a refresh does not reopen the popup.
  function onClose() {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(openParam)) return;
    url.searchParams.delete(openParam);
    url.hash = '';
    window.history.replaceState(null, '', url.pathname + url.search);
  }

  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={triggerClass}>{trigger}</button>
      <dialog
        ref={ref}
        aria-label={typeof title === 'string' ? title : undefined}
        onClose={onClose}
        onSubmit={() => ref.current?.close()}
        className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-3xl overflow-y-auto rounded-2xl border border-line bg-white p-0 text-left text-ink shadow-xl backdrop:bg-black/40"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-line bg-white px-4 py-3.5">
          <div><div className="text-sm font-semibold">{title}</div>{hint ? <div className="mt-0.5 text-[10px] text-muted">{hint}</div> : null}</div>
          <button type="button" onClick={() => ref.current?.close()} aria-label="Close" className="rounded-full p-2 text-muted hover:bg-soft hover:text-ink"><X size={16} /></button>
        </div>
        {children}
      </dialog>
    </>
  );
}
