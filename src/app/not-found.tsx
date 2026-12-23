import Link from 'next/link';
export default function NotFound() {
  return <div className="flex min-h-dvh items-center justify-center bg-paper px-6"><div className="text-center"><div className="kicker">404</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">That page is not on the shelf.</h1><p className="mt-2 text-sm text-muted">The link may be old, or the record may have moved.</p><div className="mt-5 flex justify-center gap-2"><Link href="/app" className="btn-primary">Back to the shop</Link><Link href="/" className="btn-soft">Home</Link></div></div></div>;
}
