import { Printer, Search } from 'lucide-react';

export default function Toolbar({ search, setSearch, from, setFrom, to, setTo, onPrint, extra }) {
  return (
    <div className="no-print flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-3 md:flex-row md:items-center md:justify-between">
      <div className="flex flex-1 flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <Search className="absolute right-3 top-2.5 text-slate-400" size={17} />
          <input
            className="w-full rounded-md border border-slate-200 py-2 pl-3 pr-9 text-sm outline-none focus:border-slate-400"
            placeholder="بحث"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <input className="rounded-md border border-slate-200 px-3 py-2 text-sm" type="date" value={from} onChange={(event) => setFrom(event.target.value)} />
        <input className="rounded-md border border-slate-200 px-3 py-2 text-sm" type="date" value={to} onChange={(event) => setTo(event.target.value)} />
      </div>
      <div className="flex gap-2">
        {extra}
        <button className="inline-flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-sm" onClick={onPrint}>
          <Printer size={16} />
          طباعة
        </button>
      </div>
    </div>
  );
}
