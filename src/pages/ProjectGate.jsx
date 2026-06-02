import { KeyRound } from 'lucide-react';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { verifyProjectPin } from '../services/db.js';

export default function ProjectGate() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setError('');
    const { data, error: verifyError } = await verifyProjectPin(projectId, pin);
    if (verifyError || !data) {
      setError('رمز الدخول غير صحيح. تم رفض الوصول.');
      return;
    }
    sessionStorage.setItem(`project:${projectId}:access`, 'granted');
    navigate(`/projects/${projectId}`);
  }

  return (
    <div className="mx-auto mt-16 max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-soft">
      <div className="mb-5 flex items-center gap-3">
        <div className="rounded-lg bg-slate-950 p-3 text-white">
          <KeyRound size={20} />
        </div>
        <div>
          <h1 className="text-xl font-semibold text-slate-950">دخول المشروع</h1>
          <p className="text-sm text-slate-500">أدخل رمز المشروع للمتابعة.</p>
        </div>
      </div>
      <form onSubmit={submit}>
        <input className="w-full rounded-md border border-slate-200 px-3 py-2 outline-none focus:border-slate-500" type="password" value={pin} onChange={(event) => setPin(event.target.value)} autoFocus required />
        {error ? <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
        <button className="mt-4 w-full rounded-md bg-slate-950 px-4 py-2 font-medium text-white">دخول المشروع</button>
      </form>
    </div>
  );
}
