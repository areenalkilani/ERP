import { Plus } from 'lucide-react';

export default function SectionShell({ title, action, children }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white shadow-sm">
      <div className="no-print flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold text-slate-950">{title}</h2>
        {action ? (
          <button className="inline-flex items-center justify-center gap-2 rounded-md bg-slate-950 px-3 py-2 text-sm font-medium text-white" onClick={action.onClick}>
            <Plus size={16} />
            {action.label}
          </button>
        ) : null}
      </div>
      <div className="overflow-x-auto">{children}</div>
    </section>
  );
}
