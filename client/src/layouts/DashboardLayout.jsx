import React, { useState } from 'react';
import { Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ROLE_LABELS, ROLES } from '../constants/roles';
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  BookOpen,
  CalendarCheck,
  Award,
  CreditCard,
  MessageSquareWarning,
  Bell,
  Settings,
  LogOut,
  Menu,
  X,
  User,
} from 'lucide-react';

export const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getNavLinks = () => {
    switch (user?.role) {
      case ROLES.PRINCIPAL:
      case ROLES.SUPER_ADMIN:
        return [
          { name: 'Overview', path: '/dashboard/principal', icon: LayoutDashboard },
          { name: 'Branches & Classes', path: '#branches', icon: BookOpen },
          { name: 'Students & Faculty', path: '#users', icon: Users },
          { name: 'Attendance Monitor', path: '#attendance', icon: CalendarCheck },
          { name: 'Examination & Marks', path: '#marks', icon: Award },
          { name: 'Fees & Accounts', path: '#fees', icon: CreditCard },
          { name: 'Grievances & Complaints', path: '#complaints', icon: MessageSquareWarning },
          { name: 'College Settings', path: '#settings', icon: Settings },
        ];
      case ROLES.STUDENT:
        return [
          { name: 'My Dashboard', path: '/dashboard/student', icon: LayoutDashboard },
          { name: 'My Attendance', path: '#attendance', icon: CalendarCheck },
          { name: 'Exam Marks & Grades', path: '#marks', icon: Award },
          { name: 'Fee Dues & Receipts', path: '#fees', icon: CreditCard },
          { name: 'Class Timetable', path: '#timetable', icon: BookOpen },
          { name: 'Grievances', path: '#complaints', icon: MessageSquareWarning },
        ];
      case ROLES.FACULTY:
        return [
          { name: 'Faculty Desk', path: '/dashboard/faculty', icon: LayoutDashboard },
          { name: 'Mark Attendance', path: '#attendance', icon: CalendarCheck },
          { name: 'Submit Marks', path: '#marks', icon: Award },
          { name: 'My Timetable', path: '#timetable', icon: BookOpen },
          { name: 'Homework & Materials', path: '#homework', icon: BookOpen },
        ];
      case ROLES.PARENT:
        return [
          { name: 'Child Overview', path: '/dashboard/parent', icon: LayoutDashboard },
          { name: 'Attendance Record', path: '#attendance', icon: CalendarCheck },
          { name: 'Exam Results', path: '#marks', icon: Award },
          { name: 'Fee Payments', path: '#fees', icon: CreditCard },
          { name: 'Principal Contact', path: '#complaints', icon: MessageSquareWarning },
        ];
      default:
        return [{ name: 'Dashboard', path: '/dashboard/principal', icon: LayoutDashboard }];
    }
  };

  const navLinks = getNavLinks();

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Mobile Top Header */}
      <div className="md:hidden bg-slate-900 text-white px-4 py-3 flex items-center justify-between border-b border-slate-800">
        <div className="flex items-center space-x-2">
          <GraduationCap className="w-6 h-6 text-indigo-400" />
          <span className="font-bold text-sm">Elite Junior Portal</span>
        </div>
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="p-1 rounded text-slate-300 hover:text-white"
        >
          {sidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Sidebar Navigation */}
      <aside
        className={`${
          sidebarOpen ? 'block' : 'hidden'
        } md:block w-full md:w-64 bg-slate-900 text-slate-300 flex-shrink-0 flex flex-col justify-between z-40 transition-all`}
      >
        <div>
          {/* Logo */}
          <div className="p-6 border-b border-slate-800 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center text-white shadow-sm">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white leading-tight">Elite College</h2>
              <span className="text-[10px] text-indigo-400 font-medium uppercase tracking-wider block">
                {ROLE_LABELS[user?.role] || 'Portal'}
              </span>
            </div>
          </div>

          {/* User Profile Card */}
          <div className="px-6 py-4 bg-slate-800/60 border-b border-slate-800 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-full bg-slate-700 flex items-center justify-center text-slate-200">
              <User className="w-4 h-4" />
            </div>
            <div className="overflow-hidden">
              <p className="text-xs font-semibold text-white truncate">{user?.name || user?.email}</p>
              <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="p-4 space-y-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.name}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={`flex items-center space-x-3 px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-indigo-600 text-white font-semibold'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-800 space-y-2">
          <Link
            to="/"
            className="flex items-center space-x-2 text-xs text-slate-400 hover:text-white px-3 py-2 rounded-lg hover:bg-slate-800"
          >
            <BookOpen className="w-4 h-4" />
            <span>Public Website</span>
          </Link>
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-2 text-xs text-rose-400 hover:text-rose-300 px-3 py-2 rounded-lg hover:bg-rose-950/30 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Desktop Bar */}
        <header className="hidden md:flex bg-white border-b border-slate-200 h-16 items-center justify-between px-8">
          <div>
            <h1 className="text-lg font-bold text-slate-800">
              {ROLE_LABELS[user?.role]} Workspace
            </h1>
            <p className="text-xs text-slate-500">
              Academic Year 2026–2027 • Intermediate 1st & 2nd Year
            </p>
          </div>

          <div className="flex items-center space-x-4">
            <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
              System Active • Node/Express on Render
            </span>
            <button className="p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100">
              <Bell className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Dynamic Nested Page Content */}
        <main className="p-4 sm:p-6 lg:p-8 flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;
