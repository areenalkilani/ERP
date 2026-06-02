import { useEffect, useMemo, useState } from 'react';
import Modal from '../components/Modal.jsx';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import SectionShell from './SectionShell.jsx';
import { hardDeleteRow, listTransactions, saveTransaction } from '../services/db.js';
import { inDateRange, money, textMatch, today } from '../utils/money.js';

export default function FinanceSection({ projectId, search, from, to, onChanged }) {
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);

  const load = () => listTransactions(projectId).then(({ data }) => setRows(data ?? []));
  useEffect(() => {
    load();
  }, [projectId]);

  const visible = useMemo(
    () => rows.filter((row) => inDateRange(row, from, to) && textMatch(row, search, [(r) => r.description, (r) => r.kind])),
    [rows, search, from, to],
  );

  async function save(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await saveTransaction({
      id: editing?.id,
      project_id: projectId,
      date: form.get('date'),
      kind: form.get('kind'),
      description: form.get('description'),
      amount: Number(form.get('amount')),
      source_module: 'manual',
    });
    setEditing(null);
    load();
    onChanged();
  }

  async function remove() {
    await hardDeleteRow('transactions', confirm.id);
    setConfirm(null);
    load();
    onChanged();
  }

  return (
    <SectionShell title="السجل المالي" action={{ label: 'إضافة حركة مالية', onClick: () => setEditing({ date: today(), kind: 'income' }) }}>
      <table className="min-w-full text-sm">
        <thead className="bg-slate-50 text-right text-slate-500">
          <tr><th className="p-3">التاريخ</th><th className="p-3">النوع</th><th className="p-3">الوصف</th><th className="p-3 text-left">المبلغ</th><th className="no-print p-3"></th></tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.id} className="border-t border-slate-100">
              <td className="p-3">{row.date}</td><td className="p-3">{row.kind === 'income' ? 'دخل' : 'مصروف'}</td><td className="p-3">{row.description}</td><td className="p-3 text-left font-medium">{money(row.amount)}</td>
              <td className="no-print p-3 text-left"><button className="ml-3 text-slate-600" onClick={() => setEditing(row)}>تعديل</button><button className="text-red-600" onClick={() => setConfirm(row)}>حذف</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <Modal title={editing?.id ? 'تعديل حركة مالية' : 'إضافة حركة مالية'} open={Boolean(editing)} onClose={() => setEditing(null)} width="max-w-lg">
        <form className="grid gap-4" onSubmit={save}>
          <input name="date" type="date" defaultValue={editing?.date} className="rounded-md border border-slate-200 px-3 py-2" required />
          <select name="kind" defaultValue={editing?.kind} className="rounded-md border border-slate-200 px-3 py-2"><option value="income">دخل</option><option value="expense">مصروف</option></select>
          <input name="description" placeholder="الوصف" defaultValue={editing?.description} className="rounded-md border border-slate-200 px-3 py-2" required />
          <input name="amount" type="number" step="0.01" min="0" placeholder="المبلغ" defaultValue={editing?.amount} className="rounded-md border border-slate-200 px-3 py-2" required />
          <button className="rounded-md bg-slate-950 px-4 py-2 font-medium text-white">حفظ</button>
        </form>
      </Modal>
      <ConfirmDialog open={Boolean(confirm)} title="تأكيد الحذف" message="سيتم حذف هذا السجل نهائياً من قاعدة البيانات." confirmText="حذف" onCancel={() => setConfirm(null)} onConfirm={remove} />
    </SectionShell>
  );
}
