import { updatePassword } from '@/app/actions';
export default async function ResetPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const sp = await searchParams;
  return <div className="flex min-h-dvh items-center justify-center bg-paper px-4"><div className="w-full max-w-md"><div className="kicker">New password</div><h1 className="mt-2 text-3xl font-semibold tracking-[-.04em]">Choose a new password.</h1>{sp.error?<div className="mt-4 rounded-xl border border-rose/20 bg-rose/5 px-4 py-3 text-sm text-rose">{sp.error}</div>:null}<form action={updatePassword} className="card mt-5 space-y-3 p-5"><div><label className="label">New password</label><input name="password" type="password" minLength={8} className="input" required /></div><button className="btn-primary w-full">Update password</button></form></div></div>;
}
