import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, ShieldAlert } from 'lucide-react';
import apiClient from '../../api/client';

export default function AcceptInvitationPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [invite, setInvite] = useState(null);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setError('Missing invitation token.');
      return;
    }
    apiClient
      .get(`/auth/invitations/${encodeURIComponent(token)}`)
      .then((res) => setInvite(res?.data || null))
      .catch((err) => setError(err?.response?.data?.message || err?.message || 'Invalid or expired invitation link.'));
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiClient.post(`/auth/invitations/${encodeURIComponent(token)}/accept`, { password });
      setDone(true);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || 'Unable to activate account.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2 text-blue-700 font-bold text-sm">
          <KeyRound className="w-5 h-5" /> Institutional Onboarding Activation
        </div>
        {done ? (
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4" /> Your account is activated and ready.
            </div>
            <Link to="/login" className="block text-center py-2.5 rounded-xl bg-slate-900 text-white font-bold">Proceed to Portal Login</Link>
          </div>
        ) : error ? (
          <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4" /> {error}
          </div>
        ) : invite ? (
          <form onSubmit={handleSubmit} className="space-y-3 text-xs">
            <p className="text-slate-600">Welcome <strong>{invite.full_name}</strong> ({invite.email}). Set your strong password to activate your <strong>{invite.role_display_name}</strong> account.</p>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 chars (Upper, Lower, Number, Special)"
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
            />
            <button type="submit" className="w-full py-2.5 rounded-xl bg-blue-600 text-white font-bold">Activate Account</button>
          </form>
        ) : (
          <div className="text-xs text-slate-500">Validating invitation link...</div>
        )}
      </div>
    </div>
  );
}
