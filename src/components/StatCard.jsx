import { money } from '../utils/money.js';

export default function StatCard({ label, value, tone = 'slate', icon: Icon }) {
  const tones = {
    slate: 'bg-slate-50 text-slate-900 border-slate-200',
    green: 'bg-emerald-50 text-emerald-900 border-emerald-200',
    red: 'bg-rose-50 text-rose-900 border-rose-200',
    amber: 'bg-amber-50 text-amber-900 border-amber-200',
  };

  return (
    <div className={`rounded-lg border p-4 ${tones[tone]}`}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium opacity-75">{label}</p>
        {Icon ? <Icon size={18} /> : null}
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-normal">{money(value)}</p>
    </div>
  );
}
