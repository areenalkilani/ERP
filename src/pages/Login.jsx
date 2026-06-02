import { Lock } from 'lucide-react';
import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { isSupabaseConfigured } from '../lib/supabase.js';
import { useAuth } from '../state/AuthContext.jsx';

export default function Login() {
  const { session, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (session) return <Navigate to="/" replace />;

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setError('');
    const { error: authError } = await signIn(email, password);
    setLoading(false);
    if (authError) setError(authError.message);
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f7f9] p-4">
      <form className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-soft" onSubmit={handleSubmit}>
        <div className="mb-6 flex items-center gap-3">
          <div className="rounded-lg bg-slate-950 p-3 text-white">
            <Lock size={20} />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-slate-950">تسجيل دخول المدير</h1>
            <p className="text-sm text-slate-500">الدخول متاح لحساب المدير فقط.</p>
          </div>
        </div>
        {!isSupabaseConfigured ? (
          <p className="mb-4 rounded-md bg-amber-50 p-3 text-sm text-amber-800">أضف بيانات Supabase داخل ملف `.env` أولاً.</p>
        ) : null}
        <label className="mb-3 block text-sm font-medium text-slate-700">
          البريد الإلكتروني
          <input className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 outline-none focus:border-slate-500" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        </label>
        <label className="mb-4 block text-sm font-medium text-slate-700">
          كلمة المرور
          <input className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 outline-none focus:border-slate-500" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />
        </label>
        {error ? <p className="mb-4 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        <button className="w-full rounded-md bg-slate-950 px-4 py-2 font-medium text-white disabled:opacity-60" disabled={loading || !isSupabaseConfigured}>
          {loading ? 'جاري الدخول...' : 'دخول'}
        </button>
      </form>
    </div>
  );
}
