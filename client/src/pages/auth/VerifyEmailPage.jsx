import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { GraduationCap, CheckCircle2, AlertCircle, RefreshCw, MailCheck, ArrowRight } from 'lucide-react';
import apiClient from '../../api/client';

export const VerifyEmailPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';

  const [loading, setLoading] = useState(true);
  const [success, setSuccess] = useState(false);
  const [message, setMessage] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [resendStatus, setResendStatus] = useState('');

  useEffect(() => {
    if (!token) {
      setLoading(false);
      setMessage('No verification token provided.');
      return;
    }

    const verify = async () => {
      try {
        const response = await apiClient.post('/auth/verify-email', { token });
        if (response.success) {
          setSuccess(true);
          setMessage(response.message || 'Email verified successfully.');
        } else {
          setSuccess(false);
          setMessage(response.message || 'Verification link expired or invalid.');
        }
      } catch (err) {
        setSuccess(false);
        setMessage(err.message || 'Failed to verify email. Token may be expired.');
      } finally {
        setLoading(false);
      }
    };

    verify();
  }, [token]);

  const handleResend = async (e) => {
    e.preventDefault();
    if (!resendEmail) return;

    try {
      const response = await apiClient.post('/auth/resend-verification', { email: resendEmail });
      setResendStatus(response.message || 'Verification link resent successfully.');
    } catch (err) {
      setResendStatus(err.message || 'Failed to resend verification.');
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col justify-between antialiased">
      <header className="w-full border-b border-[#E2E8F0] bg-white py-3 px-4 sm:px-8 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shadow-sm">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <span className="font-bold text-base text-[#0F172A] tracking-tight block">Apex College</span>
            <span className="text-2xs font-semibold text-[#64748B] uppercase tracking-wider block">Email Verification</span>
          </div>
        </Link>
        <Link to="/login" className="text-xs font-semibold text-[#2563EB] hover:text-blue-700">
          Sign In
        </Link>
      </header>

      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-10 text-center">
          {loading ? (
            <div className="py-8 space-y-4">
              <RefreshCw className="w-10 h-10 text-[#2563EB] animate-spin mx-auto" />
              <h2 className="text-lg font-bold text-[#0F172A]">Verifying Email Address...</h2>
              <p className="text-xs text-[#64748B]">Validating your single-use cryptographic token with security servers.</p>
            </div>
          ) : success ? (
            <div className="space-y-6">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 mb-2">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-[#0F172A]">Email Verified!</h2>
              <p className="text-xs text-[#64748B] leading-relaxed">{message}</p>
              <div className="pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-all gap-1.5"
                >
                  <span>Continue to Portal Login</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-red-50 text-red-600 mb-2">
                <AlertCircle className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-[#0F172A]">Verification Failed</h2>
              <p className="text-xs text-red-600 leading-relaxed">{message}</p>

              <div className="pt-4 border-t border-[#E2E8F0] text-left">
                <span className="block text-xs font-semibold text-[#334155] mb-2">Resend Verification Email</span>
                <form onSubmit={handleResend} className="space-y-3">
                  <input
                    type="email"
                    value={resendEmail}
                    onChange={(e) => setResendEmail(e.target.value)}
                    placeholder="Enter registered email"
                    required
                    className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                  <button
                    type="submit"
                    className="w-full py-2 rounded-xl bg-slate-900 hover:bg-black text-white font-semibold text-xs transition-colors"
                  >
                    Resend Verification Link
                  </button>
                  {resendStatus && (
                    <p className="text-2xs text-slate-600 text-center">{resendStatus}</p>
                  )}
                </form>
              </div>
            </div>
          )}
        </div>
      </main>

      <footer className="w-full border-t border-[#E2E8F0] bg-white py-3 px-4 text-center text-xs text-[#94A3B8]">
        Apex Intermediate & Degree College • Institutional Security Governance
      </footer>
    </div>
  );
};

export default VerifyEmailPage;
