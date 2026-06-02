import { ArrowRight, Settings } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useState } from 'react';
import Toolbar from '../components/Toolbar.jsx';
import FinanceSection from '../sections/FinanceSection.jsx';
import MaterialsSection from '../sections/MaterialsSection.jsx';
import WorkersSection from '../sections/WorkersSection.jsx';
import CustomersSection from '../sections/CustomersSection.jsx';

const titles = {
  finance: 'المالية',
  materials: 'المواد',
  workers: 'العمال',
  customers: 'الزبائن',
};

export default function ProjectModulePage({ admin = false }) {
  const { projectId, module } = useParams();
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [version, setVersion] = useState(0);
  const hasAccess = sessionStorage.getItem(`project:${projectId}:access`) === 'granted';

  if (!hasAccess) return <Navigate to={`/projects/${projectId}/access`} replace />;
  if (!titles[module]) return <Navigate to={`/projects/${projectId}`} replace />;

  const mode = admin ? 'settings' : 'entries';
  const showAdminButton = module !== 'finance' && !admin;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <Link to={admin ? `/projects/${projectId}/${module}` : `/projects/${projectId}`} className="inline-flex items-center gap-2 text-sm text-slate-500 hover:text-slate-950">
            <ArrowRight size={16} />
            {admin ? `رجوع إلى ${titles[module]}` : 'رجوع للمشروع'}
          </Link>
          <h1 className="mt-2 text-2xl font-semibold text-slate-950">
            {admin ? `إدارة ${titles[module]}` : titles[module]}
          </h1>
        </div>
        {showAdminButton ? (
          <Link to={`/projects/${projectId}/${module}/admin`} className="inline-flex items-center justify-center gap-2 rounded-md bg-slate-950 px-4 py-2 text-sm font-medium text-white">
            <Settings size={16} />
            الإدارة
          </Link>
        ) : null}
      </div>

      {!admin ? (
        <Toolbar search={search} setSearch={setSearch} from={from} setFrom={setFrom} to={to} setTo={setTo} onPrint={() => window.print()} />
      ) : null}

      {module === 'finance' ? <FinanceSection projectId={projectId} search={search} from={from} to={to} onChanged={() => setVersion((v) => v + 1)} /> : null}
      {module === 'materials' ? <MaterialsSection key={version} projectId={projectId} search={search} from={from} to={to} mode={mode} onChanged={() => setVersion((v) => v + 1)} /> : null}
      {module === 'workers' ? <WorkersSection key={version} projectId={projectId} search={search} from={from} to={to} mode={mode} onChanged={() => setVersion((v) => v + 1)} /> : null}
      {module === 'customers' ? <CustomersSection key={version} projectId={projectId} search={search} from={from} to={to} mode={mode} onChanged={() => setVersion((v) => v + 1)} /> : null}
    </div>
  );
}
