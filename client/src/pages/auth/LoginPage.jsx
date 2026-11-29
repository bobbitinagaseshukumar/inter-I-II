import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES, ROLE_LABELS } from '../../constants/roles';
import {
  GraduationCap,
  BookOpen,
  Award,
  Shield,
  Users,
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ArrowRight,
  KeyRound,
  ShieldAlert,
  Sparkles,
  HelpCircle,
  Phone,
  RefreshCw,
} from 'lucide-react';
import { validatePassword, calculatePasswordStrength } from '../../utils/passwordPolicy';
import apiClient from '../../api/client';

const ROLE_OPTIONS = [
  { id: 'student', label: 'Student', icon: GraduationCap, color: 'text-blue-600', activeBg: 'border-blue-600 bg-blue-50/60' },
  { id: 'faculty', label: 'Faculty', icon: BookOpen, color: 'text-emerald-600', activeBg: 'border-emerald-600 bg-emerald-50/60' },
  { id: 'principal', label: 'Principal', icon: Award, color: 'text-indigo-600', activeBg: 'border-indigo-600 bg-indigo-50/60' },
  { id: 'chairman', label: 'Chairman', icon: Shield, color: 'text-amber-600', activeBg: 'border-amber-600 bg-amber-50/60' },
  { id: 'parent', label: 'Parent', icon: Users, color: 'text-purple-600', activeBg: 'border-purple-600 bg-purple-50/60' },
];

const QUICK_DEMO_CREDENTIALS = {
  chairman: { email: 'chairman@collegeportal.edu', pass: 'College@2026A', desc: 'Supreme institutional authority & super-admin' },
  principal: { email: 'principal@collegeportal.edu', pass: 'College@2026A', desc: 'Chief Executive Academic Officer' },
  faculty: { email: 'faculty@collegeportal.edu', pass: 'College@2026A', desc: 'Faculty & departmental lecturer' },
  student: { email: 'student@collegeportal.edu', pass: 'College@2026A', desc: 'Student academic portal (STU-2026-001)' },
  parent: { email: 'parent@collegeportal.edu', pass: 'College@2026A', desc: 'Parent & guardian progress monitor' },
};

export const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') || 'student';

  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [email, setEmail] = useState(QUICK_DEMO_CREDENTIALS[initialRole]?.email || '');
  const [password, setPassword] = useState(QUICK_DEMO_CREDENTIALS[initialRole]?.pass || '');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // MFA Modal state
  const [mfaModalOpen, setMfaModalOpen] = useState(false);
  const [mfaToken, setMfaToken] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);
  const [mfaError, setMfaError] = useState('');

  // Password policy live helper
  const [showPolicyHelper, setShowPolicyHelper] = useState(false);
  const passwordRules = validatePassword(password);
  const passwordStrength = calculatePasswordStrength(password);

  const { login, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      redirectToDashboard(user.role);
    }
  }, [user]);

  const handleRoleSelect = (roleKey) => {
    setSelectedRole(roleKey);
    setError('');
    setMfaError('');
    if (QUICK_DEMO_CREDENTIALS[roleKey]) {
      setEmail(QUICK_DEMO_CREDENTIALS[roleKey].email);
      setPassword(QUICK_DEMO_CREDENTIALS[roleKey].pass);
    } else {
      setEmail('');
      setPassword('');
    }
  };

  const redirectToDashboard = (role) => {
    switch (role) {
      case 'chairman':
      case 'super_admin':
        navigate('/dashboard/chairman');
        break;
      case 'principal':
        navigate('/dashboard/principal');
        break;
      case 'faculty':
        navigate('/dashboard/faculty');
        break;
      case 'student':
        navigate('/dashboard/student');
        break;
      case 'parent':
        navigate('/dashboard/parent');
        break;
      default:
        navigate('/dashboard');
        break;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email || !password) {
      setError('Please provide both your registered identifier and password.');
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient.post('/auth/login', {
        email,
        password,
        role: selectedRole,
      });

      if (response.success && response.data) {
        // Check if MFA is required (Chairman or Principal)
        if (response.data.requireMfa) {
          setMfaToken(response.data.mfaToken);
          setMaskedEmail(response.data.maskedEmail || email);
          setMfaModalOpen(true);
          setLoading(false);
          return;
        }

        // Check if forced password reset is required
        if (response.data.mustResetPassword) {
          navigate(`/reset-password?force=true&token=${response.data.resetToken}`);
          return;
        }

        const { user: loggedInUser, accessToken } = response.data;
        localStorage.setItem('user', JSON.stringify(loggedInUser));
        localStorage.setItem('accessToken', accessToken);
        window.location.reload(); // Refresh session state into AuthProvider
      } else {
        setError(response.message || 'Invalid credentials or unauthorized for this portal.');
      }
    } catch (err) {
      setError(err.message || 'Authentication failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setMfaError('');

    if (!mfaCode || mfaCode.trim().length !== 6) {
      setMfaError('Please enter the 6-digit security code dispatched to your email.');
      return;
    }

    setMfaLoading(true);
    try {
      const response = await apiClient.post('/auth/verify-mfa', {
        mfaToken,
        otp: mfaCode.trim(),
      });

      if (response.success && response.data) {
        const { user: loggedInUser, accessToken } = response.data;
        localStorage.setItem('user', JSON.stringify(loggedInUser));
        localStorage.setItem('accessToken', accessToken);
        setMfaModalOpen(false);
        redirectToDashboard(loggedInUser.role);
      } else {
        setMfaError(response.message || 'Invalid or expired verification code.');
      }
    } catch (err) {
      setMfaError(err.message || 'MFA verification failed. Please try again.');
    } finally {
      setMfaLoading(false);
    }
  };

  const currentRoleConfig = ROLE_OPTIONS.find((r) => r.id === selectedRole) || ROLE_OPTIONS[0];

  return (
    <div className="min-h-screen bg-white text-[#0F172A] flex flex-col justify-between antialiased selection:bg-blue-100 selection:text-blue-900">
      {/* Top Slim Header */}
      <header className="w-full border-b border-[#E2E8F0] bg-white py-3 px-4 sm:px-8 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#2563EB] flex items-center justify-center text-white shadow-sm">
            <GraduationCap className="w-6 h-6" />
          </div>
          <div>
            <span className="font-bold text-base text-[#0F172A] tracking-tight block">Apex College</span>
            <span className="text-2xs font-semibold text-[#64748B] uppercase tracking-wider block">Institutional Portal</span>
          </div>
        </Link>
        <Link
          to="/"
          className="text-xs font-semibold text-[#2563EB] hover:text-blue-700 flex items-center gap-1.5 transition-colors"
        >
          <span>Return to Homepage</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </header>

      {/* Main Authentication Container */}
      <main className="flex-1 flex items-center justify-center py-10 px-4 sm:px-6 lg:px-8">
        <div className="w-full max-w-xl">
          {/* Main Card */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-sm p-6 sm:p-10">
            {/* Header Titles */}
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-blue-50 text-[#2563EB] mb-3">
                <Lock className="w-6 h-6" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight">Welcome Back</h1>
              <p className="text-sm text-[#64748B] mt-1.5">Sign in to access your official college portal.</p>
            </div>

            {/* 5-Role Selection Tabs */}
            <div className="mb-8">
              <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-2.5">
                Select Your Access Portal
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {ROLE_OPTIONS.map((item) => {
                  const Icon = item.icon;
                  const isSelected = selectedRole === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleRoleSelect(item.id)}
                      className={`
                        flex flex-col items-center justify-center p-3 rounded-xl border text-center transition-all
                        ${
                          isSelected
                            ? `${item.activeBg} border-2 shadow-xs font-bold text-[#0F172A]`
                            : 'border-[#E2E8F0] hover:border-slate-300 bg-white text-[#64748B] hover:text-[#0F172A]'
                        }
                      `}
                    >
                      <Icon className={`w-5 h-5 mb-1.5 ${isSelected ? item.color : 'text-slate-400'}`} />
                      <span className="text-xs">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dynamic Role Alert Banner */}
            <div className="mb-6 p-3 rounded-xl bg-slate-50 border border-[#E2E8F0] flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <currentRoleConfig.icon className={`w-4 h-4 ${currentRoleConfig.color}`} />
                <span className="text-[#334155] font-medium">
                  Signing into: <strong className="text-[#0F172A]">{currentRoleConfig.label} Gateway</strong>
                </span>
              </div>
              {(selectedRole === 'chairman' || selectedRole === 'principal') && (
                <span className="inline-flex items-center gap-1 text-2xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  <ShieldAlert className="w-3 h-3" />
                  MFA Protected
                </span>
              )}
            </div>

            {/* Error Message */}
            {error && (
              <div className="mb-6 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Identifier Input */}
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                  {selectedRole === 'student' && 'Student ID or Registered Email'}
                  {selectedRole === 'faculty' && 'Faculty ID or Official Email'}
                  {selectedRole === 'principal' && 'Official Principal Email'}
                  {selectedRole === 'chairman' && 'Official Chairman Email'}
                  {selectedRole === 'parent' && 'Registered Parent Email or Mobile'}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder={
                      selectedRole === 'student'
                        ? 'e.g. STU-2026-001 or student@collegeportal.edu'
                        : selectedRole === 'faculty'
                        ? 'e.g. faculty@collegeportal.edu'
                        : selectedRole === 'parent'
                        ? 'e.g. parent@collegeportal.edu'
                        : `${selectedRole}@collegeportal.edu`
                    }
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-all"
                  />
                </div>
              </div>

              {/* Password Input */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-[#334155]">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-[#2563EB] hover:text-blue-700 transition-colors"
                  >
                    Forgot password?
                  </Link>
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setShowPolicyHelper(true)}
                    required
                    placeholder="Enter account password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm text-[#0F172A] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Policy & Strength Guide */}
                {showPolicyHelper && password && (
                  <div className="mt-3 p-3.5 rounded-xl bg-slate-50 border border-[#E2E8F0] text-2xs space-y-2">
                    <div className="flex items-center justify-between font-semibold text-[#475569]">
                      <span>Password Strength:</span>
                      <span
                        className={`font-bold ${
                          passwordStrength.color === 'emerald'
                            ? 'text-emerald-600'
                            : passwordStrength.color === 'blue'
                            ? 'text-blue-600'
                            : passwordStrength.color === 'amber'
                            ? 'text-amber-600'
                            : 'text-red-500'
                        }`}
                      >
                        {passwordStrength.label}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          passwordStrength.score >= 4
                            ? 'w-full bg-emerald-500'
                            : passwordStrength.score === 3
                            ? 'w-3/4 bg-blue-500'
                            : passwordStrength.score === 2
                            ? 'w-1/2 bg-amber-500'
                            : 'w-1/4 bg-red-500'
                        }`}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-slate-600 pt-1">
                      <span className={`flex items-center gap-1 ${passwordRules.minLength ? 'text-emerald-600 font-medium' : ''}`}>
                        {passwordRules.minLength ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-300" />}
                        Min 8 characters
                      </span>
                      <span className={`flex items-center gap-1 ${passwordRules.uppercase ? 'text-emerald-600 font-medium' : ''}`}>
                        {passwordRules.uppercase ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-300" />}
                        1 uppercase letter (A-Z)
                      </span>
                      <span className={`flex items-center gap-1 ${passwordRules.lowercase ? 'text-emerald-600 font-medium' : ''}`}>
                        {passwordRules.lowercase ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-300" />}
                        1 lowercase letter (a-z)
                      </span>
                      <span className={`flex items-center gap-1 ${passwordRules.number ? 'text-emerald-600 font-medium' : ''}`}>
                        {passwordRules.number ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-300" />}
                        1 number (0-9)
                      </span>
                      <span className={`flex items-center gap-1 col-span-2 ${passwordRules.specialCharacter ? 'text-emerald-600 font-medium' : ''}`}>
                        {passwordRules.specialCharacter ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3 text-slate-300" />}
                        1 special character (!@#$%^&*...)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Remember me & Security note */}
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded text-[#2563EB] border-slate-300 focus:ring-blue-500"
                  />
                  <span>Remember this device</span>
                </label>
                <span className="flex items-center gap-1 text-slate-400">
                  <Shield className="w-3.5 h-3.5 text-slate-400" />
                  256-bit Encrypted
                </span>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white font-semibold text-sm shadow-sm hover:shadow transition-all flex items-center justify-center gap-2 disabled:opacity-70 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Verifying Credentials...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to {currentRoleConfig.label} Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Quick Demo Credentials Assistant */}
            <div className="mt-8 pt-6 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between mb-3">
                <span className="text-2xs font-bold uppercase tracking-wider text-[#64748B] flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                  Quick Evaluation Demo Logins
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-2xs">
                {Object.entries(QUICK_DEMO_CREDENTIALS).map(([key, item]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => handleRoleSelect(key)}
                    className={`
                      text-left p-2.5 rounded-lg border transition-all
                      ${selectedRole === key ? 'border-blue-400 bg-blue-50/50' : 'border-slate-200 hover:border-slate-300 bg-white'}
                    `}
                  >
                    <div className="font-semibold text-[#0F172A] capitalize flex items-center justify-between">
                      <span>{key} Demo</span>
                      <span className="text-2xs font-mono text-slate-400">College@2026A</span>
                    </div>
                    <div className="text-slate-500 truncate mt-0.5">{item.email}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Institutional Security Notice Footer */}
          <div className="text-center mt-6 text-xs text-[#64748B] space-y-1">
            <p>Apex Intermediate & Degree College • Code: 24018</p>
            <p className="flex items-center justify-center gap-2 text-2xs text-slate-400">
              <span>Need help? Contact Admissions & IT Support:</span>
              <a href="tel:+919876543210" className="text-[#2563EB] hover:underline font-medium">
                +91 98765-43210
              </a>
            </p>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full border-t border-[#E2E8F0] bg-white py-3 px-4 text-center text-xs text-[#94A3B8]">
        © {new Date().getFullYear()} Apex College Management System. All institutional rights reserved.
      </footer>

      {/* MFA Security Code Modal for Chairman & Principal */}
      {mfaModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl border border-[#E2E8F0] shadow-xl p-6 sm:p-8 animate-in fade-in duration-200">
            <div className="text-center mb-6">
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-amber-50 text-amber-600 mb-3">
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-[#0F172A]">Privileged Security Verification</h3>
              <p className="text-xs text-[#64748B] mt-1.5 leading-relaxed">
                A 6-digit verification code has been dispatched to your official registered email:
                <br />
                <strong className="text-[#0F172A] font-semibold">{maskedEmail}</strong>
              </p>
            </div>

            {mfaError && (
              <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                <span>{mfaError}</span>
              </div>
            )}

            <form onSubmit={handleMfaSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#475569] uppercase tracking-wider mb-2 text-center">
                  Enter 6-Digit Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="000000"
                  autoFocus
                  required
                  className="w-full text-center text-2xl font-bold tracking-widest py-3 rounded-xl border border-[#CBD5E1] bg-white text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-transparent"
                />
                <p className="text-2xs text-center text-slate-400 mt-2">
                  (In testing environments, enter code <strong>123456</strong> or check Brevo email)
                </p>
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setMfaModalOpen(false)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-semibold text-xs hover:bg-slate-50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={mfaLoading || mfaCode.length !== 6}
                  className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs shadow-xs transition-all disabled:opacity-60"
                >
                  {mfaLoading ? 'Verifying...' : 'Confirm & Proceed'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoginPage;
