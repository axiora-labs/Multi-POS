export default function Loading() {
  return <div className="animate-pulse space-y-3"><div className="h-8 w-64 rounded-lg bg-line/70" /><div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({length:4}).map((_,i)=><div key={i} className="h-24 rounded-2xl bg-white" />)}</div><div className="h-80 rounded-2xl bg-white" /></div>;
}
