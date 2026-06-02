import { Plus, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Modal from '../components/Modal.jsx';
import StatCard from '../components/StatCard.jsx';
import Toolbar from '../components/Toolbar.jsx';
import { createProject, listProjects, listTransactions } from '../services/db.js';
import { inDateRange, money } from '../utils/money.js';

export default function Dashboard() {
  const navigate = useNavigate();
  const [projects, setProjects] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: '', pin: '' });
  const [saving, setSaving] = useState(false);

  async function load() {
    const [{ data: projectRows }, { data: transactionRows }] = await Promise.all([
      listProjects(),
      listTransactions(),
    ]);
    setProjects(projectRows ?? []);
    setTransactions(transactionRows ?? []);
  }

  useEffect(() => {
    load();
  }, []);

  const filteredTransactions = useMemo(
    () => transactions.filter((row) => inDateRange(row, from, to)),
    [transactions, from, to],
  );

  const totals = useMemo(() => {
    const income = filteredTransactions.filter((row) => row.kind === 'income').reduce((acc, row) => acc + Number(row.amount), 0);
    const expenses = filteredTransactions.filter((row) => row.kind === 'expense').reduce((acc, row) => acc + Number(row.amount), 0);
    return { income, expenses, profit: income - expenses };
  }, [filteredTransactions]);

  const visibleProjects = projects.filter((project) => project.name.toLowerCase().includes(search.toLowerCase()));

  async function submitProject(event) {
    event.preventDefault();
    setSaving(true);
    const { error } = await createProject(form);
    setSaving(false);
    if (!error) {
      setModalOpen(false);
      setForm({ name: '', pin: '' });
      load();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">نظرة عامة على المشاريع</h1>
          <p className="text-sm text-slate-500">التقرير العام يجمع الحركات المالية من كل المشاريع.</p>
        </div>
        <button className="inline-flex items-center justify-center gap-2 rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white" onClick={() => setModalOpen(true)}>
          <Plus size={16} />
          إضافة مشروع جديد
        </button>
      </div>

      <Toolbar search={search} setSearch={setSearch} from={from} setFrom={setFrom} to={to} setTo={setTo} onPrint={() => window.print()} />

      <section className="grid gap-4 md:grid-cols-3">
        <StatCard label="إجمالي الدخل" value={totals.income} tone="green" icon={TrendingUp} />
        <StatCard label="إجمالي المصاريف" value={totals.expenses} tone="red" icon={TrendingDown} />
        <StatCard label="صافي الربح" value={totals.profit} tone={totals.profit >= 0 ? 'slate' : 'amber'} icon={Wallet} />
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {visibleProjects.map((project) => {
          const projectTx = filteredTransactions.filter((row) => row.project_id === project.id);
          const income = projectTx.filter((row) => row.kind === 'income').reduce((acc, row) => acc + Number(row.amount), 0);
          const expenses = projectTx.filter((row) => row.kind === 'expense').reduce((acc, row) => acc + Number(row.amount), 0);
          return (
            <button key={project.id} className="rounded-lg border border-slate-200 bg-white p-5 text-right shadow-sm transition hover:border-slate-400" onClick={() => navigate(`/projects/${project.id}/access`)}>
              <h2 className="text-lg font-semibold text-slate-950">{project.name}</h2>
              <div className="mt-4 grid grid-cols-3 gap-2 text-sm">
                <span><b className="block text-emerald-700">{money(income)}</b>الدخل</span>
                <span><b className="block text-rose-700">{money(expenses)}</b>المصاريف</span>
                <span><b className="block text-slate-900">{money(income - expenses)}</b>الربح</span>
              </div>
            </button>
          );
        })}
      </section>

      <Modal title="إضافة مشروع جديد" open={modalOpen} onClose={() => setModalOpen(false)} width="max-w-md">
        <form className="space-y-4" onSubmit={submitProject}>
          <label className="block text-sm font-medium text-slate-700">
            اسم المشروع
            <input className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </label>
          <label className="block text-sm font-medium text-slate-700">
            رمز دخول المشروع
            <input className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2" type="password" value={form.pin} onChange={(event) => setForm({ ...form, pin: event.target.value })} required minLength={4} />
          </label>
          <button className="w-full rounded-md bg-slate-950 px-4 py-2 font-medium text-white" disabled={saving}>
            {saving ? 'جاري الحفظ...' : 'إنشاء المشروع'}
          </button>
        </form>
      </Modal>
    </div>
  );
}
