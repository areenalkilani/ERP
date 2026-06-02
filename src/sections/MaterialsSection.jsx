import { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import { hardDeleteRow, listMaterialSettings, listMaterials, saveMaterial, saveMaterialSetting } from '../services/db.js';
import { inDateRange, money, textMatch, today } from '../utils/money.js';
import SectionShell from './SectionShell.jsx';

export default function MaterialsSection({ projectId, search, from, to, onChanged, mode = 'all' }) {
  const [settings, setSettings] = useState([]);
  const [rows, setRows] = useState([]);
  const [editing, setEditing] = useState(null);
  const [setting, setSetting] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const showSettings = mode === 'all' || mode === 'settings';
  const showEntries = mode === 'all' || mode === 'entries';

  const load = () => Promise.all([listMaterialSettings(projectId), listMaterials(projectId)]).then(([s, r]) => {
    setSettings(s.data ?? []);
    setRows(r.data ?? []);
  });

  useEffect(() => {
    load();
  }, [projectId]);

  const visible = useMemo(
    () => rows.filter((row) => inDateRange(row, from, to) && textMatch(row, search, [(r) => r.material_settings?.name, (r) => r.expense_description])),
    [rows, search, from, to],
  );

  async function saveSetting(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    await saveMaterialSetting({
      id: setting?.id,
      project_id: projectId,
      name: form.get('name'),
      base_price: Number(form.get('base_price')),
      unit_type: form.get('unit_type'),
      pieces_per_container: Number(form.get('pieces_per_container') || 0),
    });
    setSetting(null);
    load();
    onChanged?.();
  }

  async function saveEntry(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const material = settings.find((item) => item.id === form.get('material_setting_id'));
    const quantity = Number(form.get('quantity'));
    const baseCost = quantity * Number(material?.base_price || 0);
    const extraAmount = Number(form.get('expense_amount') || 0);
    await saveMaterial({
      id: editing?.id,
      project_id: projectId,
      material_setting_id: form.get('material_setting_id'),
      date: form.get('date'),
      quantity,
      cost: baseCost,
      status_received: form.get('status_received') === 'on',
      status_paid: form.get('status_paid') === 'on',
      expense_description: form.get('expense_description'),
      expense_amount: extraAmount,
      total_cost: baseCost + extraAmount,
    });
    setEditing(null);
    load();
    onChanged?.();
  }

  async function removeEntry() {
    await hardDeleteRow('materials', confirm.id);
    setConfirm(null);
    load();
    onChanged?.();
  }

  async function removeSetting(id) {
    await hardDeleteRow('material_settings', id);
    load();
    onChanged?.();
  }

  return (
    <div className="space-y-4">
      {showSettings ? (
        <SectionShell title="إدارة أنواع المواد" action={{ label: 'إضافة نوع مادة', onClick: () => setSetting({ unit_type: 'piece' }) }}>
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-right text-slate-500">
              <tr><th className="p-3">النوع</th><th className="p-3">الوحدة</th><th className="p-3">قطع/حاوية</th><th className="p-3 text-left">السعر الأساسي</th><th className="no-print p-3"></th></tr>
            </thead>
            <tbody>{settings.map((item) => (
              <tr key={item.id} className="border-t border-slate-100">
                <td className="p-3">{item.name}</td>
                <td className="p-3">{item.unit_type === 'piece' ? 'قطعة' : 'حاوية'}</td>
                <td className="p-3">{item.pieces_per_container || '-'}</td>
                <td className="p-3 text-left">{money(item.base_price)}</td>
                <td className="no-print p-3 text-left"><button className="ml-3 text-slate-600" onClick={() => setSetting(item)}>تعديل</button><button className="text-red-600" onClick={() => removeSetting(item.id)}>حذف</button></td>
              </tr>
            ))}</tbody>
          </table>
        </SectionShell>
      ) : null}

      {showEntries ? (
        <SectionShell title="جدول المواد" action={{ label: 'إضافة مادة', onClick: () => setEditing({ date: today(), status_received: true }) }}>
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-right text-slate-500">
              <tr><th className="p-3">التاريخ</th><th className="p-3">المادة</th><th className="p-3">الكمية</th><th className="p-3">الحالة</th><th className="p-3">مصروف إضافي</th><th className="p-3 text-left">المجموع</th><th className="no-print p-3"></th></tr>
            </thead>
            <tbody>{visible.map((row) => (
              <tr key={row.id} className="border-t border-slate-100">
                <td className="p-3">{row.date}</td>
                <td className="p-3">{row.material_settings?.name}</td>
                <td className="p-3">{row.quantity}</td>
                <td className="p-3">{row.status_received ? 'تم الاستلام' : 'لم يتم الاستلام'} / {row.status_paid ? 'مدفوع' : 'غير مدفوع'}</td>
                <td className="p-3">{row.expense_description} {row.expense_amount ? money(row.expense_amount) : ''}</td>
                <td className="p-3 text-left font-medium">{money(row.total_cost)}</td>
                <td className="no-print p-3 text-left"><button className="ml-3 text-slate-600" onClick={() => setEditing(row)}>تعديل</button><button className="text-red-600" onClick={() => setConfirm(row)}>حذف</button></td>
              </tr>
            ))}</tbody>
          </table>
        </SectionShell>
      ) : null}

      <Modal title="نوع المادة" open={Boolean(setting)} onClose={() => setSetting(null)} width="max-w-lg">
        <form className="grid gap-4" onSubmit={saveSetting}>
          <input name="name" placeholder="نوع المادة" defaultValue={setting?.name} className="rounded-md border border-slate-200 px-3 py-2" required />
          <input name="base_price" type="number" step="0.01" min="0" placeholder="سعر الشراء" defaultValue={setting?.base_price} className="rounded-md border border-slate-200 px-3 py-2" required />
          <select name="unit_type" defaultValue={setting?.unit_type} className="rounded-md border border-slate-200 px-3 py-2"><option value="piece">بالقطعة</option><option value="container">بالحاوية</option></select>
          <input name="pieces_per_container" type="number" step="1" min="0" placeholder="عدد القطع في الحاوية" defaultValue={setting?.pieces_per_container} className="rounded-md border border-slate-200 px-3 py-2" />
          <button className="rounded-md bg-slate-950 px-4 py-2 font-medium text-white">حفظ</button>
        </form>
      </Modal>

      <Modal title="إدخال مادة" open={Boolean(editing)} onClose={() => setEditing(null)} width="max-w-lg">
        <form className="grid gap-4" onSubmit={saveEntry}>
          <input name="date" type="date" defaultValue={editing?.date} className="rounded-md border border-slate-200 px-3 py-2" required />
          <select name="material_setting_id" defaultValue={editing?.material_setting_id} className="rounded-md border border-slate-200 px-3 py-2" required>{settings.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>
          <input name="quantity" type="number" step="0.01" min="0" placeholder="الكمية" defaultValue={editing?.quantity} className="rounded-md border border-slate-200 px-3 py-2" required />
          <label className="flex items-center gap-2 text-sm"><input name="status_received" type="checkbox" defaultChecked={editing?.status_received} /> تم الاستلام</label>
          <label className="flex items-center gap-2 text-sm"><input name="status_paid" type="checkbox" defaultChecked={editing?.status_paid} /> مدفوع</label>
          <input name="expense_description" placeholder="وصف المصروف الإضافي" defaultValue={editing?.expense_description} className="rounded-md border border-slate-200 px-3 py-2" />
          <input name="expense_amount" type="number" step="0.01" min="0" placeholder="قيمة المصروف الإضافي" defaultValue={editing?.expense_amount} className="rounded-md border border-slate-200 px-3 py-2" />
          <button className="rounded-md bg-slate-950 px-4 py-2 font-medium text-white">حفظ</button>
        </form>
      </Modal>

      <ConfirmDialog open={Boolean(confirm)} title="تأكيد الحذف" message="سيتم حذف هذا السجل نهائياً من قاعدة البيانات." confirmText="حذف" onCancel={() => setConfirm(null)} onConfirm={removeEntry} />
    </div>
  );
}
