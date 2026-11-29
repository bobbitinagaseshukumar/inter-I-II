import React, { useState, useEffect } from 'react';
import apiClient from '../../api/client';
import {
  Users,
  BookOpen,
  CalendarCheck,
  CreditCard,
  MessageSquareWarning,
  TrendingUp,
  ShieldCheck,
  Building,
  CheckCircle2,
} from 'lucide-react';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';

export const PrincipalDashboard = () => {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const branchRes = await apiClient.get('/branches');
        setBranches(branchRes.data || []);
      } catch (err) {
        console.error('Error loading branches in principal dashboard:', err);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  return (
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-slate-900 to-indigo-950 text-white rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-sm">
        <div>
          <Badge variant="primary" className="bg-indigo-900 text-indigo-200 border-indigo-700 mb-2">
            Central Administrative Control
          </Badge>
          <h2 className="text-2xl font-bold">Principal Operational Command Center</h2>
          <p className="text-slate-300 text-xs sm:text-sm mt-1 max-w-xl">
            Real-time oversight over 1st & 2nd Year admissions, faculty assignments, daily student attendance, examination results, and online fee reconciliation.
          </p>
        </div>
        <div className="flex-shrink-0 bg-white/10 backdrop-blur-md rounded-xl p-3 border border-white/15 text-center">
          <p className="text-xs text-indigo-300 uppercase tracking-wider font-semibold">Active Session</p>
          <p className="text-lg font-bold text-white">2026–2027</p>
        </div>
      </div>

      {/* KPI Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card className="border-l-4 border-l-indigo-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Total Enrolled</p>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-1">360 Students</h3>
              <p className="text-xs text-slate-500 mt-1">180 1st Year • 180 2nd Year</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Users className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Today's Attendance</p>
              <h3 className="text-2xl font-extrabold text-emerald-600 mt-1">94.2%</h3>
              <p className="text-xs text-slate-500 mt-1">339 Present • 21 Absent</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CalendarCheck className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Fee Collection</p>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-1">₹ 42.8 Lakh</h3>
              <p className="text-xs text-amber-600 font-medium mt-1">82% of Term Target Paid</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
              <CreditCard className="w-5 h-5" />
            </div>
          </div>
        </Card>

        <Card className="border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase tracking-wider">Student Grievances</p>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-1">2 Open</h3>
              <p className="text-xs text-slate-500 mt-1">Principal Direct Review</p>
            </div>
            <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center">
              <MessageSquareWarning className="w-5 h-5" />
            </div>
          </div>
        </Card>
      </div>

      {/* Branch Breakdown Section */}
      <Card
        title="College Branches Management (Configurable)"
        subtitle="Active Intermediate academic branches and capacity allocation"
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase font-semibold border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Branch Code</th>
                <th className="py-3 px-4">Stream Name</th>
                <th className="py-3 px-4">1st Year Sections</th>
                <th className="py-3 px-4">2nd Year Sections</th>
                <th className="py-3 px-4">Total Capacity</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {branches.map((b) => (
                <tr key={b.code} className="hover:bg-slate-50/75">
                  <td className="py-3 px-4 font-bold text-indigo-600">{b.code}</td>
                  <td className="py-3 px-4 font-semibold text-slate-800">{b.name}</td>
                  <td className="py-3 px-4 text-slate-600">Section A, B (60 each)</td>
                  <td className="py-3 px-4 text-slate-600">Section A, B (60 each)</td>
                  <td className="py-3 px-4 font-medium text-slate-700">{b.seatCapacity} Seats</td>
                  <td className="py-3 px-4">
                    <Badge variant="success">Active Stream</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default PrincipalDashboard;
