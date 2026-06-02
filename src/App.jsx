import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import { isSupabaseConfigured, supabaseError } from './lib/supabase.js';
import Dashboard from './pages/Dashboard.jsx';
import Login from './pages/Login.jsx';
import ProjectDashboard from './pages/ProjectDashboard.jsx';
import ProjectGate from './pages/ProjectGate.jsx';
import ProjectModulePage from './pages/ProjectModulePage.jsx';
import { useAuth } from './state/AuthContext.jsx';

function Protected({ children }) {
  const { loading, session } = useAuth();

  if (!isSupabaseConfigured) return <SetupNotice error={supabaseError} />;
  if (loading) return <div className="p-6 text-sm text-slate-600">جاري فحص الجلسة...</div>;
  if (!session) return <Navigate to="/login" replace />;

  return <Layout>{children}</Layout>;
}

function SetupNotice({ error }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <div className="max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-soft">
        <h1 className="text-xl font-semibold text-slate-950">بيانات Supabase مطلوبة</h1>
        <p className="mt-2 text-sm text-slate-600">
          أنشئ ملف `.env` وأضف رابط Supabase والمفتاح، ثم شغّل ملف SQL الخاص بقاعدة البيانات.
        </p>
        {error ? <pre className="mt-4 overflow-auto rounded-md bg-slate-950 p-3 text-xs text-white">{error}</pre> : null}
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <Protected>
            <Dashboard />
          </Protected>
        }
      />
      <Route
        path="/projects/:projectId/access"
        element={
          <Protected>
            <ProjectGate />
          </Protected>
        }
      />
      <Route
        path="/projects/:projectId"
        element={
          <Protected>
            <ProjectDashboard />
          </Protected>
        }
      />
      <Route
        path="/projects/:projectId/:module"
        element={
          <Protected>
            <ProjectModulePage />
          </Protected>
        }
      />
      <Route
        path="/projects/:projectId/:module/admin"
        element={
          <Protected>
            <ProjectModulePage admin />
          </Protected>
        }
      />
    </Routes>
  );
}
