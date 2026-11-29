import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES, ROLE_LABELS } from '../../constants/roles';
import { GraduationCap, Lock, Mail, Eye, EyeOff, AlertCircle, ArrowLeft, CheckCircle } from 'lucide-react';
import Button from '../../components/common/Button';

const TEST_CREDS = {
  [ROLES.PRINCIPAL]: { email: 'principal@collegeportal.edu', pass: 'Principal@2026' },
  [ROLES.STUDENT]: { email: 'student@collegeportal.edu', pass: 'Student@2026' },
  [ROLES.PARENT]: { email: 'parent@collegeportal.edu', pass: 'Parent@2026' },
  [ROLES.FACULTY]: { email: 'faculty@collegeportal.edu', pass: 'Faculty@2026' },
  [ROLES.ACCOUNTANT]: { email: 'accountant@collegeportal.edu', pass: 'Accountant@2026' },
  [ROLES.ADMISSION_STAFF]: { email: 'admission@collegeportal.edu', pass: 'Admission@2026' },
};

export const LoginPage = () => {
  const [searchParams] = useSearchParams();
  const initialRole = searchParams.get('role') || ROLES.PRINCIPAL;
  const [selectedRole, setSelectedRole] = useState(initialRole);
  const [email, setEmail] = useState(TEST_CREDS[initialRole]?.email || '');
  const [password, setPassword] = useState(TEST_CREDS[initialRole]?.pass || '');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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
    if (TEST_CREDS[roleKey]) {
      setEmail(TEST_CREDS[roleKey].email);
      setPassword(TEST_CREDS[roleKey].pass);
    }
  };

  const redirectToDashboard = (role) => {
    switch (role) {
      case ROLES.PRINCIPAL:
      case ROLES.SUPER_ADMIN:
        navigate('/dashboard/principal');
        break;
      case ROLES.STUDENT:
        navigate('/dashboard/student');
        break;
      case ROLES.PARENT:
        navigate('/dashboard/parent');
        break;
      case ROLES.FACULTY:
        navigate('/dashboard/faculty');
        break;
      default:
        navigate('/dashboard/principal');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const loggedInUser = await login(email, password);
      redirectToDashboard(loggedInUser.role);
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center">
        <Link to="/" className="inline-flex items-center space-x-2 text-indigo-600 font-bold mb-2">
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm">Back to Home</span>
        </Link>
        <div className="mx-auto w-12 h-12 rounded-2xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-200">
          <GraduationCap className="w-7 h-7" />
        </div>
        <h2 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
          College Portal Authentication
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Select your institutional role to access your dedicated workspace
        </p>
      </div>

      <div className="mt-6 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white py-8 px-6 shadow-sm border border-slate-200 rounded-2xl sm:px-10 space-y-6">
          {/* Role Selection Tabs */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
              Select User Role
            </label>
            <div className="grid grid-cols-3 gap-2">
              {[
                { key: ROLES.PRINCIPAL, label: 'Principal' },
                { key: ROLES.FACULTY, label: 'Faculty' },
                { key: ROLES.STUDENT, label: 'Student' },
                { key: ROLES.PARENT, label: 'Parent' },
                { key: ROLES.ACCOUNTANT, label: 'Accountant' },
                { key: ROLES.ADMISSION_STAFF, label: 'Admission' },
              ].map((r) => (
                <button
                  key={r.key}
                  type="button"
                  onClick={() => handleRoleSelect(r.key)}
                  className={`py-2 px-2.5 rounded-lg text-xs font-semibold border transition-all text-center ${
                    selectedRole === r.key
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start space-x-2 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Login Form */}
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Institutional Email Address
              </label>
              <div className="relative rounded-md shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="name@collegeportal.edu"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password
              </label>
              <div className="relative rounded-md shadow-xs">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-9 pr-10 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center text-slate-600">
                <input type="checkbox" defaultChecked className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 mr-2" />
                Remember this session
              </label>
              <a href="#forgot" className="text-indigo-600 hover:underline">
                Forgot password?
              </a>
            </div>

            <Button
              type="submit"
              loading={loading}
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium"
            >
              Sign In to {ROLE_LABELS[selectedRole]}
            </Button>
          </form>

          {/* Quick Credential Test Helper Banner */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs space-y-1 text-slate-600">
            <div className="flex items-center space-x-1 font-semibold text-slate-700">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
              <span>Development Test Account Loaded:</span>
            </div>
            <p className="font-mono text-[11px] text-slate-600">{email} / {password}</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
