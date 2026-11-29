import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ROLES, ROLE_LABELS } from '../../constants/roles';
import { GraduationCap, Menu, X, LogIn, LogOut, LayoutDashboard, UserCheck } from 'lucide-react';

export const Header = () => {
  const { user, logout } = useAuth();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const getDashboardPath = () => {
    if (!user) return '/login';
    switch (user.role) {
      case ROLES.PRINCIPAL:
      case ROLES.SUPER_ADMIN:
        return '/dashboard/principal';
      case ROLES.STUDENT:
        return '/dashboard/student';
      case ROLES.FACULTY:
        return '/dashboard/faculty';
      case ROLES.PARENT:
        return '/dashboard/parent';
      default:
        return '/dashboard/principal';
    }
  };

  return (
    <header className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Brand Identity */}
          <Link to="/" className="flex items-center space-x-3 group">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center text-white shadow-md shadow-indigo-200 group-hover:scale-105 transition-transform">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <span className="font-bold text-slate-900 text-base sm:text-lg block leading-tight">
                Elite Junior College
              </span>
              <span className="text-[11px] font-medium text-slate-500 tracking-wide uppercase block">
                Intermediate 1st & 2nd Year Portal
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-6 text-sm font-medium text-slate-600">
            <Link to="/" className="hover:text-indigo-600 transition-colors">
              Home
            </Link>
            <a href="#branches" className="hover:text-indigo-600 transition-colors">
              Branches (MPC / BiPC / MA)
            </a>
            <a href="#system" className="hover:text-indigo-600 transition-colors">
              System Architecture
            </a>

            {user ? (
              <div className="flex items-center space-x-3 border-l border-slate-200 pl-6">
                <Link
                  to={getDashboardPath()}
                  className="inline-flex items-center space-x-2 text-indigo-600 font-semibold bg-indigo-50 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  <span>{ROLE_LABELS[user.role] || 'Dashboard'}</span>
                </Link>
                <button
                  onClick={handleLogout}
                  className="inline-flex items-center space-x-1.5 text-slate-600 hover:text-rose-600 transition-colors p-1.5"
                  title="Logout"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center space-x-3 border-l border-slate-200 pl-6">
                <Link
                  to="/login"
                  className="inline-flex items-center space-x-2 bg-indigo-600 text-white font-medium px-4 py-2 rounded-lg shadow-sm hover:bg-indigo-700 transition-all"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Portal Login</span>
                </Link>
              </div>
            )}
          </nav>

          {/* Mobile menu trigger */}
          <div className="flex md:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md text-slate-600 hover:text-slate-900 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-2 pb-4 space-y-3">
          <Link
            to="/"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-slate-700 font-medium py-1.5 hover:text-indigo-600"
          >
            Home
          </Link>
          <a
            href="#branches"
            onClick={() => setMobileMenuOpen(false)}
            className="block text-slate-700 font-medium py-1.5 hover:text-indigo-600"
          >
            Branches (MPC / BiPC / MA)
          </a>
          {user ? (
            <div className="pt-2 border-t border-slate-100 space-y-2">
              <Link
                to={getDashboardPath()}
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center space-x-2 bg-indigo-50 text-indigo-700 py-2 rounded-lg font-medium"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>Go to {ROLE_LABELS[user.role] || 'Dashboard'}</span>
              </Link>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full inline-flex items-center justify-center space-x-2 text-rose-600 py-2 rounded-lg font-medium hover:bg-rose-50"
              >
                <LogOut className="w-4 h-4" />
                <span>Logout</span>
              </button>
            </div>
          ) : (
            <div className="pt-2 border-t border-slate-100">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full inline-flex items-center justify-center space-x-2 bg-indigo-600 text-white py-2 rounded-lg font-medium"
              >
                <LogIn className="w-4 h-4" />
                <span>Portal Login</span>
              </Link>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

export default Header;
