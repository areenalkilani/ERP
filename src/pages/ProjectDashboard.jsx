import { Link, Navigate, useParams } from 'react-router-dom';
import { useEffect, useMemo, useState } from 'react';
import { Boxes, BriefcaseBusiness, CircleDollarSign, ReceiptText, Users } from 'lucide-react';
import StatCard from '../components/StatCard.jsx';
import Toolbar from '../components/Toolbar.jsx';
import { getProject, listCustomerRecords, listMaterials, listTransactions, listWorkerTasks } from '../services/db.js';
import { inDateRange } from '../utils/money.js';

const modules = [
  { id: 'finance', title: 'المالية', description: 'الدخل والمصاريف والتقارير', icon: CircleDollarSign },
  { id: 'materials', title: 'المواد', description: 'إدخال المواد والفواتير والمخزون', icon: Boxes },
  { id: 'workers', title: 'العمال', description: 'مهام العمال والتكاليف والرواتب', icon: Users },
  { id: 'customers', title: 'الزبائن', description: 'الخدمات والفواتير حسب الزبون', icon: BriefcaseBusiness },
];

export default function ProjectDashboard() {
  const { projectId } = useParams();
  const [project, setProject] = useState(null);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [snapshot, setSnapshot] = useState({ transactions: [], materials: [], tasks: [], customers: [] });

  const hasAccess = sessionStorage.getItem(`project:${projectId}:access`) === 'granted';

  useEffect(() => {
    if (!hasAccess) return;
    getProject(projectId).then(({ data }) => setProject(data));
    Promise.all([
      listTransactions(projectId),
      listMaterials(projectId),
      listWorkerTasks(projectId),
      listCustomerRecords(projectId),
    ]).then(([tx, materials, tasks, customers]) => {
      setSnapshot({
        transactions: tx.data ?? [],
        materials: materials.data ?? [],
        tasks: tasks.data ?? [],
        customers: customers.data ?? [],
      });
    });
  }, [projectId, hasAccess]);

  const totals = useMemo(() => {
    const tx = snapshot.transactions.filter((row) => inDateRange(row, from, to));
    const income = tx.filter((row) => row.kind === 'income').reduce((acc, row) => acc + Number(row.amount), 0);
    const expenses = tx.filter((row) => row.kind === 'expense').reduce((acc, row) => acc + Number(row.amount), 0);
    return { income, expenses, profit: income - expenses };
  }, [snapshot.transactions, from, to]);

  const stockWarnings = useMemo(() => {
    const stock = new Map();
    snapshot.materials.forEach((entry) => {
      const current = stock.get(entry.material_setting_id) ?? { name: entry.material_settings?.name, received: 0, consumed: 0 };
      if (entry.status_received) current.received += Number(entry.quantity || 0);
      stock.set(entry.material_setting_id, current);
    });
    snapshot.tasks.forEach((task) => {
      if (!task.material_setting_id) return;
      const current = stock.get(task.material_setting_id) ?? { name: task.material_settings?.name, received: 0, consumed: 0 };
      current.consumed += Number(task.material_quantity_used || 0);
      stock.set(task.material_setting_id, current);
    });
    return [...stock.values()].filter((item) => item.received - item.consumed <= 3);
  }, [snapshot.materials, snapshot.tasks]);

  if (!hasAccess) return <Navigate to={`/projects/${projectId}/access`} replace />;

  const visibleModules = modules.filter((item) => item.title.includes(search) || item.description.includes(search));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-950">{project?.name ?? 'مشروع'}</h1>
        <p className="text-sm text-slate-500">اختر القسم الذي تريد العمل عليه.</p>
      </div>

      <Toolbar search={search} setSearch={setSearch} from={from} setFrom={setFrom} to={to} setTo={setTo} onPrint={() => window.print()} />

      {stockWarnings.length ? (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <b>تنبيه مخزون منخفض:</b> {stockWarnings.map((item) => `${item.name ?? 'مادة'} (${item.received - item.consumed} متبقي)`).join(', ')}
        </div>
      ) : null}

      <section className="grid gap-4 md:grid-cols-3">
        <StatCard label="إجمالي الدخل" value={totals.income} tone="green" icon={ReceiptText} />
        <StatCard label="إجمالي المصاريف" value={totals.expenses} tone="red" icon={ReceiptText} />
        <StatCard label="الربح / الخسارة" value={totals.profit} tone={totals.profit >= 0 ? 'slate' : 'amber'} icon={ReceiptText} />
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {visibleModules.map(({ id, title, description, icon: Icon }) => (
          <Link key={id} to={`/projects/${projectId}/${id}`} className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-400">
            <Icon className="text-slate-700" size={24} />
            <h2 className="mt-4 text-lg font-semibold text-slate-950">{title}</h2>
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
