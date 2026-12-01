import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet, Layers, FileCheck, DollarSign } from 'lucide-react';
import { ChairmanHeader, ToastBanner } from './ChairmanShared';
import { FinancialControlTab } from '../superadmin/tabs/FinancialControlTab';
import { FeeGovernanceTab } from '../superadmin/tabs/FeeGovernanceTab';
import FeeManagementPage from '../fees/FeeManagementPage';
import AccountantDashboard from '../accountant/AccountantDashboard';

/**
 * Chairman Dedicated Fee & Financial Management Views
 * Cleanly separates Treasury Overview, Fee Categories & Structures, Fee Assignment,
 * Payment Transactions, UTR/Proof Verifications, and Pending Dues & Reports.
 */
export const ChairmanFeeTreasuryPage = ({ mode = 'dashboard' }) => {
  const [notice, setNotice] = useState(null);
  const showNotification = (message, type = 'success') => setNotice({ message, type });

  const meta = {
    dashboard: {
      title: 'Fee & Financial Treasury Overview',
      sub: 'Live assigned fees, verified online/cash/UTR collections, pending balances, channel recovery, and audit receipts.',
    },
    categories: {
      title: 'Fee Categories & Versioned Structures',
      sub: 'Manage Tuition, Exam, Library, Lab, Hostel, Transport categories and Chairman-approved fee versions.',
    },
    assign: {
      title: 'Publish Fees to Branches, Sections & Students',
      sub: 'Assign class-wide or custom fee schedules, scholarship concessions, and academic installment due dates.',
    },
    transactions: {
      title: 'Verified Payment Transactions & Receipts',
      sub: 'Full chronological transaction ledger with GST/receipt generation and CSV financial exports.',
    },
    utr: {
      title: 'UTR / Bank Proof Verification Queue',
      sub: 'Review student/parent UPI UTR numbers and uploaded bank receipts; only verified entries reduce balances.',
    },
    dues: {
      title: 'Student Dues Register & Treasury Reports',
      sub: 'Inspect overdue/pending fee balances by branch and section and download institutional statements.',
    },
  }[mode] || { title: 'Fee & Financial Management', sub: '' };

  return (
    <div className="space-y-6">
      <ChairmanHeader
        eyebrow="Fee & Financial Management • Part 12"
        title={meta.title}
        subtitle={meta.sub}
        actions={
          <div className="flex flex-wrap gap-1.5 text-xs font-semibold">
            {[
              { key: 'dashboard', label: 'Treasury Overview', to: '/dashboard/chairman/fees/dashboard', icon: Wallet },
              { key: 'categories', label: 'Categories & Structures', to: '/dashboard/chairman/fees/categories', icon: Layers },
              { key: 'assign', label: 'Assign Fees', to: '/dashboard/chairman/fees/assign', icon: DollarSign },
              { key: 'utr', label: 'UTR Queue', to: '/dashboard/chairman/fees/utr', icon: FileCheck },
            ].map((pill) => {
              const Icon = pill.icon;
              return (
                <Link
                  key={pill.key}
                  to={pill.to}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                    mode === pill.key
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{pill.label}</span>
                </Link>
              );
            })}
          </div>
        }
      />

      <ToastBanner notice={notice} onClear={() => setNotice(null)} />

      {mode === 'dashboard' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
          <FinancialControlTab />
        </div>
      )}

      {mode === 'categories' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
            <FeeGovernanceTab showNotification={showNotification} />
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
            <AccountantDashboard defaultTab="categories" />
          </div>
        </div>
      )}

      {mode === 'assign' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
          <FeeManagementPage />
        </div>
      )}

      {mode === 'transactions' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
          <AccountantDashboard defaultTab="transactions" />
        </div>
      )}

      {mode === 'utr' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
          <AccountantDashboard defaultTab="verification" />
        </div>
      )}

      {mode === 'dues' && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-6 shadow-xs">
          <AccountantDashboard defaultTab="students" />
        </div>
      )}
    </div>
  );
};

export default ChairmanFeeTreasuryPage;
