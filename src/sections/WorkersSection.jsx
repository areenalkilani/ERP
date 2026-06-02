import { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../components/ConfirmDialog.jsx';
import Modal from '../components/Modal.jsx';
import { hardDeleteRow, listMaterialSettings, listMaterials, listWorkerRates, listWorkers, listWorkerTasks, saveWorker, saveWorkerRate, saveWorkerTask } from '../services/db.js';
import { inDateRange, money, textMatch, today } from '../utils/money.js';
import SectionShell from './SectionShell.jsx';

const LOW_STOCK_LIMIT = 3;

export default function WorkersSection({ projectId, search, from, to, onChanged, mode = 'all' }) {
  const [workers, setWorkers] = useState([]);
  const [taskTypes, setTaskTypes] = useState([]);
  const [materials, setMaterials] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [workerModal, setWorkerModal] = useState(null);
  const [taskTypeModal, setTaskTypeModal] = useState(null);
  const [taskModal, setTaskModal] = useState(null);
  const [selectedMaterialId, setSelectedMaterialId] = useState('');
  const [confirm, setConfirm] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const showSettings = mode === 'all' || mode === 'settings';
  const showEntries = mode === 'all' || mode === 'entries';

  const load = () => Promise.all([listWorkers(projectId), listWorkerRates(projectId), listWorkerTasks(projectId), listMaterialSettings(projectId)]).then(([w, r, t, m]) => {
    setWorkers(w.data ?? []);
    setTaskTypes(r.data ?? []);
    setTasks(t.data ?? []);
    setMaterials(m.data ?? []);
    setError(r.error?.message ?? w.error?.message ?? t.error?.message ?? m.error?.message ?? '');
  });

  useEffect(() => {
    load();
  }, [projectId]);

  useEffect(() => {
    setSelectedMaterialId(taskModal?.material_setting_id ?? '');
  }, [taskModal]);

  const visible = useMemo(
    () => tasks.filter((row) => inDateRange(row, from, to) && textMatch(row, search, [(r) => r.work_type, (r) => r.workers?.name])),
    [tasks, search, from, to],
  );

  async function saveWorkerForm(event) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const { error: saveError } = await saveWorker({ id: workerModal?.id, project_id: projectId, name: form.get('name') });
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setWorkerModal(null);
    load();
    onChanged?.();
  }

  async function saveTaskTypeForm(event) {
    event.preventDefault();
    setError('');
    const form = new FormData(event.currentTarget);
    const { error: saveError } = await saveWorkerRate({
      id: taskTypeModal?.id,
      project_id: projectId,
      task_type: form.get('task_type'),
      cost_per_unit: Number(form.get('cost_per_unit')),
    });
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setTaskTypeModal(null);
    load();
    onChanged?.();
  }

  async function saveTaskForm(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    const form = new FormData(event.currentTarget);
    const materialId = form.get('material_setting_id') || null;
    const taskType = taskTypes.find((item) => item.id === form.get('task_type_id'));
    const quantity = Number(form.get('quantity'));
    const materialQuantityUsed = materialId ? Number(form.get('material_quantity_used') || 0) : 0;

    const { error: saveError } = await saveWorkerTask({
      id: taskModal?.id,
      project_id: projectId,
      worker_id: form.get('worker_id'),
      work_type: taskType?.task_type ?? '',
      quantity,
      date: form.get('date'),
      cost: quantity * Number(taskType?.cost_per_unit || 0),
      material_setting_id: materialId,
      material_quantity_used: materialQuantityUsed,
    });

    if (saveError) {
      setError(saveError.message);
      return;
    }

    setTaskModal(null);
    await load();
    onChanged?.();

    if (materialId && materialQuantityUsed > 0) {
      await notifyMaterialStock(materialId);
    }
  }

  async function notifyMaterialStock(materialId) {
    const [{ data: materialRows }, { data: taskRows }] = await Promise.all([
      listMaterials(projectId),
      listWorkerTasks(projectId),
    ]);
    const received = (materialRows ?? [])
      .filter((row) => row.material_setting_id === materialId && row.status_received)
      .reduce((total, row) => total + Number(row.quantity || 0), 0);
    const consumed = (taskRows ?? [])
      .filter((row) => row.material_setting_id === materialId)
      .reduce((total, row) => total + Number(row.material_quantity_used || 0), 0);
    const remaining = received - consumed;
    const materialName = materials.find((item) => item.id === materialId)?.name ?? 'المادة';

    if (remaining <= 0) {
      const message = `تنبيه: ${materialName} خلصت من المخزون.`;
      setNotice(message);
      window.alert(message);
    } else if (remaining <= LOW_STOCK_LIMIT) {
      const message = `تنبيه مخزون منخفض: ${materialName} متبقي ${remaining}.`;
      setNotice(message);
      window.alert(message);
    }
  }

  async function removeTask() {
    await hardDeleteRow('worker_tasks', confirm.id);
    setConfirm(null);
    load();
    onChanged?.();
  }

  async function removeSetting(table, id) {
    await hardDeleteRow(table, id);
    load();
    onChanged?.();
  }

  const selectedTaskTypeId = taskTypes.find((item) => item.task_type === taskModal?.work_type)?.id ?? '';

  return (
    <div className="space-y-4">
      {error ? <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div> : null}
      {notice ? <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">{notice}</div> : null}

      {showSettings ? (
        <SectionShell title="إدارة العمال والمهام">
          <div className="grid gap-4 p-4 lg:grid-cols-2">
            <div>
              <div className="mb-3 flex items-center justify-between"><h3 className="font-medium">أسماء العمال</h3><button className="rounded-md border border-slate-200 px-3 py-2 text-sm" onClick={() => setWorkerModal({})}>إضافة عامل</button></div>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {workers.map((worker) => <li key={worker.id} className="flex items-center justify-between p-3 text-sm"><span>{worker.name}</span><span><button className="ml-3 text-slate-600" onClick={() => setWorkerModal(worker)}>تعديل</button><button className="text-red-600" onClick={() => removeSetting('workers', worker.id)}>حذف</button></span></li>)}
              </ul>
            </div>
            <div>
              <div className="mb-3 flex items-center justify-between"><h3 className="font-medium">أنواع المهام وتكلفتها</h3><button className="rounded-md border border-slate-200 px-3 py-2 text-sm" onClick={() => setTaskTypeModal({})}>إضافة مهمة</button></div>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {taskTypes.map((taskType) => <li key={taskType.id} className="flex items-center justify-between p-3 text-sm"><span>{taskType.task_type} - {money(taskType.cost_per_unit)}</span><span><button className="ml-3 text-slate-600" onClick={() => setTaskTypeModal(taskType)}>تعديل</button><button className="text-red-600" onClick={() => removeSetting('worker_task_types', taskType.id)}>حذف</button></span></li>)}
              </ul>
            </div>
          </div>
        </SectionShell>
      ) : null}

      {showEntries ? (
        <SectionShell title="جدول شغل العمال" action={{ label: 'إضافة شغل عامل', onClick: () => setTaskModal({ date: today(), material_setting_id: '' }) }}>
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-right text-slate-500"><tr><th className="p-3">التاريخ</th><th className="p-3">العامل</th><th className="p-3">المهمة</th><th className="p-3">العدد</th><th className="p-3">المادة المستخدمة</th><th className="p-3 text-left">التكلفة</th><th className="no-print p-3"></th></tr></thead>
            <tbody>{visible.map((row) => <tr key={row.id} className="border-t border-slate-100"><td className="p-3">{row.date}</td><td className="p-3">{row.workers?.name}</td><td className="p-3">{row.work_type}</td><td className="p-3">{row.quantity}</td><td className="p-3">{row.material_settings?.name ?? '-'} {row.material_quantity_used || ''}</td><td className="p-3 text-left font-medium">{money(row.cost)}</td><td className="no-print p-3 text-left"><button className="ml-3 text-slate-600" onClick={() => setTaskModal(row)}>تعديل</button><button className="text-red-600" onClick={() => setConfirm(row)}>حذف</button></td></tr>)}</tbody>
          </table>
        </SectionShell>
      ) : null}

      <Modal title="عامل" open={Boolean(workerModal)} onClose={() => setWorkerModal(null)} width="max-w-md"><form className="grid gap-4" onSubmit={saveWorkerForm}><input name="name" placeholder="اسم العامل" defaultValue={workerModal?.name} className="rounded-md border border-slate-200 px-3 py-2" required /><button className="rounded-md bg-slate-950 px-4 py-2 font-medium text-white">حفظ</button></form></Modal>
      <Modal title="مهمة وتكلفتها" open={Boolean(taskTypeModal)} onClose={() => setTaskTypeModal(null)} width="max-w-md"><form className="grid gap-4" onSubmit={saveTaskTypeForm}><input name="task_type" placeholder="اسم المهمة" defaultValue={taskTypeModal?.task_type} className="rounded-md border border-slate-200 px-3 py-2" required /><input name="cost_per_unit" type="number" step="0.01" min="0" placeholder="تكلفة المهمة الواحدة" defaultValue={taskTypeModal?.cost_per_unit} className="rounded-md border border-slate-200 px-3 py-2" required /><button className="rounded-md bg-slate-950 px-4 py-2 font-medium text-white">حفظ</button></form></Modal>
      <Modal title="شغل عامل" open={Boolean(taskModal)} onClose={() => setTaskModal(null)} width="max-w-lg"><form className="grid gap-4" onSubmit={saveTaskForm}><input name="date" type="date" defaultValue={taskModal?.date} className="rounded-md border border-slate-200 px-3 py-2" required /><select name="worker_id" defaultValue={taskModal?.worker_id} className="rounded-md border border-slate-200 px-3 py-2" required>{workers.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select><select name="task_type_id" defaultValue={selectedTaskTypeId} className="rounded-md border border-slate-200 px-3 py-2" required>{taskTypes.map((item) => <option key={item.id} value={item.id}>{item.task_type} - {money(item.cost_per_unit)}</option>)}</select><input name="quantity" type="number" step="0.01" min="0" placeholder="العدد: 0.5 أو 1.25 أو 1.5" defaultValue={taskModal?.quantity} className="rounded-md border border-slate-200 px-3 py-2" required /><select name="material_setting_id" value={selectedMaterialId} onChange={(event) => setSelectedMaterialId(event.target.value)} className="rounded-md border border-slate-200 px-3 py-2"><option value="">بدون استهلاك مواد</option>{materials.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select><input name="material_quantity_used" type="number" step="0.01" min="0" placeholder={selectedMaterialId ? 'كمية المادة المستخدمة' : 'اختر مادة لتفعيل الكمية'} defaultValue={selectedMaterialId ? taskModal?.material_quantity_used : ''} disabled={!selectedMaterialId} className="rounded-md border border-slate-200 px-3 py-2 disabled:bg-slate-100 disabled:text-slate-400" /><button className="rounded-md bg-slate-950 px-4 py-2 font-medium text-white">حفظ</button></form></Modal>
      <ConfirmDialog open={Boolean(confirm)} title="تأكيد الحذف" message="سيتم حذف هذا السجل نهائياً من قاعدة البيانات." confirmText="حذف" onCancel={() => setConfirm(null)} onConfirm={removeTask} />
    </div>
  );
}
