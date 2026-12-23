import { redirect } from 'next/navigation';
import { getAuthContext, workspaceLocked } from '@/lib/auth';

export const S = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim();
export const N = (fd: FormData, k: string, d = 0) => {
  const n = Number(fd.get(k));
  return Number.isFinite(n) ? n : d;
};
export const B = (fd: FormData, k: string) => fd.get(k) === 'on' || fd.get(k) === 'true';

export function fail(path: string, message: string): never {
  redirect(`${path}${path.includes('?') ? '&' : '?'}error=${encodeURIComponent(message)}`);
}

export function done(path: string, message: string): never {
  redirect(`${path}${path.includes('?') ? '&' : '?'}message=${encodeURIComponent(message)}`);
}

export async function ctxOrRedirect(path = '/app') {
  const ctx = await getAuthContext();
  if (!ctx) redirect('/login');
  if (workspaceLocked(ctx) && !path.startsWith('/app/billing')) fail('/app/billing', 'Your trial has ended. Request a plan to continue.');
  return ctx;
}

/** Only redirect back to an in-app path, never to an arbitrary URL. */
export function safeBack(fd: FormData, fallback: string) {
  const back = S(fd, 'back');
  return back.startsWith('/app/') && !back.startsWith('//') ? back : fallback;
}
