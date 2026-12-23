'use client';
import { useEffect } from 'react';
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return <div className="flex min-h-dvh items-center justify-center bg-paper px-6"><div className="max-w-md text-center"><div className="kicker">Something broke</div><h1 className="mt-2 text-2xl font-semibold tracking-[-.03em]">We could not load that screen.</h1><p className="mt-2 text-sm text-muted">The sale ledger is safe. Try again, and if it repeats, check the server logs.</p><div className="mt-5 flex justify-center gap-2"><button onClick={reset} className="btn-primary">Try again</button><a href="/app" className="btn-soft">Back to dashboard</a></div></div></div>;
}
