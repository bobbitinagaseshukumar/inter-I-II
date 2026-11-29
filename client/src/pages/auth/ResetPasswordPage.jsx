import React, { useState } from 'react';
import { useSearchParams, useNavigate, Link } from 'react-router-dom';
import {
  GraduationCap,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  KeyRound,
  ShieldCheck,
} from 'lucide-react';
import { validatePassword, calculatePasswordStrength } from '../../utils/passwordPolicy';
import apiClient from '../../api/client';

export const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const isForce = searchParams.get('force') === 'true';

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');

  const navigate = useNavigate();

  const rules = validatePassword(newPassword);
  const strength = calculatePasswordStrength(newPassword);
  const passwordsMatch = newPassword && confirmPassword && newPassword === confirmPassword;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!rules.isValid) {
      setError('Please satisfy all mandatory password requirements.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    if (!token) {
      setError('Password reset token is missing or invalid.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient.post('/auth/reset-password', {
        token,
        newPassword,
        confirmPassword,
      });

      if (response.success) {
        setSuccess(true);
      } else {
        setError(response.message || 'Failed to update password.');
      }
    } catch (err) {
      setError(err.message || 'Password update failed. Token may be expired or reused.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col justify-between antialiased selection:bg-blue-100 selection:text-blue-900">
      {/* Header */}
      <header className="w-full border-b border-[#E2E8F0] bg-white py-3 px-4 sm:px-8 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shadow-sm">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <span className="font-bold text-base text-[#0F172A] tracking-tight block">Apex College</span>
            <span className="text-2xs font-semibold text-[#64748B] uppercase tracking-wider block">Security Gateway</span>
          </div>
        </Link>
        <Link
          to="/login"
          className="text-xs font-semibold text-[#2563EB] hover:text-blue-700 transition-colors"
        >
          Sign In
        </Link>
      </header>

      {/* Main Form */}
      <main className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6">
        <div className="w-full max-w-lg bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-10">
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 text-[#2563EB] mb-3">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-bold text-[#0F172A]">
              {isForce ? 'Mandatory Password Update' : 'Set New Password'}
            </h1>
            <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">
              {isForce
                ? 'Your account requires an immediate password update by institutional policy before continuing.'
                : 'Create a strong, policy-compliant password to secure your college portal access.'}
            </p>
          </div>

          {success ? (
            <div className="space-y-6 animate-in fade-in duration-300 text-center">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs leading-relaxed flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 flex-shrink-0" />
                <div className="text-left">
                  <strong className="block font-semibold">Password Successfully Updated!</strong>
                  Your credentials have been securely stored. Previous sessions have been revoked.
                </div>
              </div>

              <button
                type="button"
                onClick={() => navigate('/login')}
                className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-all"
              >
                Proceed to Portal Login
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* New Password */}
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">New Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    placeholder="Enter new password (e.g. College@2026A)"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">Confirm New Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    placeholder="Re-enter new password"
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-all"
                  />
                </div>
                {confirmPassword && (
                  <p className={`text-2xs mt-1.5 font-medium ${passwordsMatch ? 'text-emerald-600' : 'text-red-500'}`}>
                    {passwordsMatch ? '✓ Passwords match' : '✗ Passwords do not match'}
                  </p>
                )}
              </div>

              {/* Live Password Rules Meter */}
              <div className="p-4 rounded-xl bg-slate-50 border border-[#E2E8F0] text-2xs space-y-2.5">
                <div className="flex items-center justify-between font-semibold text-[#475569]">
                  <span>Mandatory Security Requirements:</span>
                  <span
                    className={`font-bold ${
                      strength.color === 'emerald'
                        ? 'text-emerald-600'
                        : strength.color === 'blue'
                        ? 'text-blue-600'
                        : strength.color === 'amber'
                        ? 'text-amber-600'
                        : 'text-red-500'
                    }`}
                  >
                    {strength.label}
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      strength.score >= 4
                        ? 'w-full bg-emerald-500'
                        : strength.score === 3
                        ? 'w-3/4 bg-blue-500'
                        : strength.score === 2
                        ? 'w-1/2 bg-amber-500'
                        : 'w-1/4 bg-red-500'
                    }`}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-slate-600 pt-1">
                  <span className={`flex items-center gap-1.5 ${rules.minLength ? 'text-emerald-600 font-medium' : ''}`}>
                    {rules.minLength ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 text-slate-300" />}
                    At least 8 characters
                  </span>
                  <span className={`flex items-center gap-1.5 ${rules.uppercase ? 'text-emerald-600 font-medium' : ''}`}>
                    {rules.uppercase ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 text-slate-300" />}
                    1 uppercase letter (A-Z)
                  </span>
                  <span className={`flex items-center gap-1.5 ${rules.lowercase ? 'text-emerald-600 font-medium' : ''}`}>
                    {rules.lowercase ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 text-slate-300" />}
                    1 lowercase letter (a-z)
                  </span>
                  <span className={`flex items-center gap-1.5 ${rules.number ? 'text-emerald-600 font-medium' : ''}`}>
                    {rules.number ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 text-slate-300" />}
                    1 number (0-9)
                  </span>
                  <span className={`flex items-center gap-1.5 col-span-2 ${rules.specialCharacter ? 'text-emerald-600 font-medium' : ''}`}>
                    {rules.specialCharacter ? <CheckCircle2 className="w-3.5 h-3.5" /> : <XCircle className="w-3.5 h-3.5 text-slate-300" />}
                    1 special character (!@#$%^&*...)
                  </span>
                </div>
              </div>

              {/* Submit */}
              <button
                type="submit"
                disabled={loading || !rules.isValid || !passwordsMatch}
                className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-xs shadow-xs transition-all flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Updating Password...</span>
                  </>
                ) : (
                  <span>Update Password & Secure Account</span>
                )}
              </button>
            </form>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-[#E2E8F0] bg-white py-3 px-4 text-center text-xs text-[#94A3B8]">
        Apex Intermediate & Degree College • Enterprise Authentication & Identity Access Management
      </footer>
    </div>
  );
};

export default ResetPasswordPage;
