/**
 * College Fee Management & Financial Operations Portal
 * Module 05: Complete Fee Structures, Accounts, Razorpay, Offline Cashier, Receipts & Reports
 */

import React, { useState, useEffect, useMemo } from 'react';
import {
  CreditCard,
  DollarSign,
  Receipt,
  FileText,
  CheckCircle2,
  AlertCircle,
  Clock,
  ArrowUpRight,
  ArrowDownLeft,
  Search,
  Filter,
  Plus,
  RefreshCw,
  Printer,
  Download,
  Building,
  UserCheck,
  ShieldCheck,
  Percent,
  Banknote,
  Send,
  Eye,
  Check,
  X,
  Award,
  Wallet,
  Sparkles,
} from 'lucide-react';
import {
  Card,
  Button,
  Badge,
  Input,
  Select,
  Modal,
  Tabs,
} from '../../components/ui';
import { PageHeader } from '../../components/common';

// Format currency helper
const formatCurrency = (val) => {
  const num = Number(val) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(num);
};

export default function FeeManagementPage() {
  const [activeTab, setActiveTab] = useState('structures');
  const [rolePerspective, setRolePerspective] = useState('admin'); // 'admin', 'accountant', 'student', 'parent'
  const [selectedStudentId, setSelectedStudentId] = useState('stu-001');
  const [searchQuery, setSearchQuery] = useState('');
  const [notification, setNotification] = useState(null);

  // Modals
  const [isPayModalOpen, setIsPayModalOpen] = useState(false);
  const [isOfflineModalOpen, setIsOfflineModalOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [isConcessionModalOpen, setIsConcessionModalOpen] = useState(false);
  const [isRefundModalOpen, setIsRefundModalOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);

  // Form states
  const [paymentAmount, setPaymentAmount] = useState('18600');
  const [selectedInstallmentId, setSelectedInstallmentId] = useState('2');
  const [offlineMethod, setOfflineMethod] = useState('cheque');
  const [offlineReference, setOfflineReference] = useState('');
  const [offlineBank, setOfflineBank] = useState('');
  const [concessionAmount, setConcessionAmount] = useState('5000');
  const [concessionReason, setConcessionReason] = useState('');
  const [refundAmount, setRefundAmount] = useState('1200');
  const [refundReason, setRefundReason] = useState('');

  // Local reactive state simulating backend data
  const [feeHeads, setFeeHeads] = useState([
    { id: 1, name: 'Tuition Fee', code: 'TUITION', default_amount: 35000.00, is_mandatory: true },
    { id: 2, name: 'Admission Fee', code: 'ADMISSION', default_amount: 5000.00, is_mandatory: true },
    { id: 3, name: 'Laboratory Fee', code: 'LABORATORY', default_amount: 8000.00, is_mandatory: true },
    { id: 4, name: 'Library Fee', code: 'LIBRARY', default_amount: 2500.00, is_mandatory: true },
    { id: 5, name: 'Examination Fee', code: 'EXAMINATION', default_amount: 3000.00, is_mandatory: true },
    { id: 6, name: 'Development Fee', code: 'DEVELOPMENT', default_amount: 4000.00, is_mandatory: true },
    { id: 7, name: 'Sports Fee', code: 'SPORTS', default_amount: 1500.00, is_mandatory: true },
    { id: 8, name: 'Computer & IT Fee', code: 'COMPUTER', default_amount: 3000.00, is_mandatory: true },
    { id: 9, name: 'Transport Fee', code: 'TRANSPORT', default_amount: 18000.00, is_mandatory: false },
    { id: 10, name: 'Hostel & Dining Fee', code: 'HOSTEL', default_amount: 45000.00, is_mandatory: false },
  ]);

  const [feeStructures, setFeeStructures] = useState([
    {
      id: 1,
      name: 'MPC 1st Year Standard Academic Fee',
      code: 'FS-MPC-1YR-2026',
      branch: 'MPC',
      year: '1st Year',
      total_amount: 62000.00,
      installments_allowed: 3,
      category: 'General',
      active_students: 45,
    },
    {
      id: 2,
      name: 'BiPC 1st Year Standard Academic Fee',
      code: 'FS-BIPC-1YR-2026',
      branch: 'BiPC',
      year: '1st Year',
      total_amount: 64000.00,
      installments_allowed: 3,
      category: 'General',
      active_students: 38,
    },
  ]);

  const [studentAccounts, setStudentAccounts] = useState([
    {
      id: 'fa-stu-001',
      student_id: 'stu-001',
      student_name: 'Aarav Sharma',
      roll_number: '2026-MPC-001',
      admission_number: 'ADM-2026-0881',
      branch_name: 'MPC',
      year_name: '1st Year',
      section_name: 'Section A',
      total_fee: 62000.00,
      concession_amount: 0.00,
      net_payable: 62000.00,
      total_paid: 24800.00,
      balance_due: 37200.00,
      overdue_amount: 18600.00,
      credit_balance: 0.00,
      status: 'partially_paid',
      installments: [
        { id: 1, installment_name: '1st Installment (Term 1)', amount: 24800.00, paid_amount: 24800.00, balance_amount: 0.00, due_date: '2026-07-15', status: 'paid' },
        { id: 2, installment_name: '2nd Installment (Midterm)', amount: 18600.00, paid_amount: 0.00, balance_amount: 18600.00, due_date: '2026-11-15', status: 'overdue' },
        { id: 3, installment_name: '3rd Installment (Pre-Final)', amount: 18600.00, paid_amount: 0.00, balance_amount: 18600.00, due_date: '2027-01-20', status: 'pending' },
      ],
    },
    {
      id: 'fa-stu-002',
      student_id: 'stu-002',
      student_name: 'Diya Patel',
      roll_number: '2026-MPC-002',
      admission_number: 'ADM-2026-0882',
      branch_name: 'MPC',
      year_name: '1st Year',
      section_name: 'Section A',
      total_fee: 62000.00,
      concession_amount: 8750.00,
      net_payable: 53250.00,
      total_paid: 53250.00,
      balance_due: 0.00,
      overdue_amount: 0.00,
      credit_balance: 0.00,
      status: 'paid',
      installments: [
        { id: 4, installment_name: '1st Installment', amount: 21300.00, paid_amount: 21300.00, balance_amount: 0.00, due_date: '2026-07-15', status: 'paid' },
        { id: 5, installment_name: '2nd Installment', amount: 15975.00, paid_amount: 15975.00, balance_amount: 0.00, due_date: '2026-11-15', status: 'paid' },
        { id: 6, installment_name: '3rd Installment', amount: 15975.00, paid_amount: 15975.00, balance_amount: 0.00, due_date: '2027-01-20', status: 'paid' },
      ],
    },
    {
      id: 'fa-stu-003',
      student_id: 'stu-003',
      student_name: 'Ishaan Verma',
      roll_number: '2026-BIPC-001',
      admission_number: 'ADM-2026-0891',
      branch_name: 'BiPC',
      year_name: '1st Year',
      section_name: 'Section B',
      total_fee: 64000.00,
      concession_amount: 0.00,
      net_payable: 64000.00,
      total_paid: 0.00,
      balance_due: 64000.00,
      overdue_amount: 25600.00,
      credit_balance: 0.00,
      status: 'unpaid',
      installments: [
        { id: 7, installment_name: '1st Installment', amount: 25600.00, paid_amount: 0.00, balance_amount: 25600.00, due_date: '2026-07-15', status: 'overdue' },
        { id: 8, installment_name: '2nd Installment', amount: 19200.00, paid_amount: 0.00, balance_amount: 19200.00, due_date: '2026-11-15', status: 'overdue' },
        { id: 9, installment_name: '3rd Installment', amount: 19200.00, paid_amount: 0.00, balance_amount: 19200.00, due_date: '2027-01-20', status: 'pending' },
      ],
    },
  ]);

  const [ledgerEntries, setLedgerEntries] = useState([
    {
      id: 'led-001',
      student_id: 'stu-001',
      entry_type: 'fee_assigned',
      debit: 62000.00,
      credit: 0.00,
      running_balance: 62000.00,
      description: 'Initial Fee Structure Assignment: MPC 1st Year Standard Academic Fee',
      date: '2026-06-15 09:30',
    },
    {
      id: 'led-002',
      student_id: 'stu-001',
      entry_type: 'payment_received',
      debit: 0.00,
      credit: 24800.00,
      running_balance: 37200.00,
      description: '1st Installment payment verified via Razorpay (Online)',
      date: '2026-07-10 14:22',
    },
  ]);

  const [receipts, setReceipts] = useState([
    {
      id: 'rec-001',
      receipt_number: 'REC-20260710-881A',
      student_id: 'stu-001',
      student_name: 'Aarav Sharma',
      roll_number: '2026-MPC-001',
      admission_number: 'ADM-2026-0881',
      branch_name: 'MPC',
      year_name: '1st Year',
      receipt_date: '2026-07-10 14:22',
      amount_paid: 24800.00,
      payment_method: 'Online (Razorpay UPI)',
      transaction_reference: 'TXN-RZP-99214',
      fee_installment_name: '1st Installment (Term 1)',
      balance_remaining: 37200.00,
    },
  ]);

  const [offlineQueue, setOfflineQueue] = useState([
    {
      id: 'off-001',
      student_id: 'stu-001',
      student_name: 'Aarav Sharma',
      amount: 18600.00,
      payment_method: 'Cheque',
      reference_number: 'CHQ-899214',
      bank_name: 'State Bank of India',
      cheque_date: '2026-11-20',
      submitted_by: 'Cashier Desk 1',
      status: 'pending_verification',
      date: '2026-11-20 10:15',
    },
  ]);

  const [concessions, setConcessions] = useState([
    {
      id: 'con-001',
      student_id: 'stu-002',
      student_name: 'Diya Patel',
      concession_name: 'Merit Academic Excellence Award (25%)',
      amount: 8750.00,
      reason: 'Scored 94.2% in matriculation examinations.',
      status: 'approved',
      date: '2026-06-20',
    },
  ]);

  const [refunds, setRefunds] = useState([
    {
      id: 'ref-001',
      refund_number: 'REF-20261125-992B',
      student_id: 'stu-001',
      student_name: 'Aarav Sharma',
      requested_amount: 1200.00,
      reason: 'Accidental duplicate laboratory equipment deposit refund.',
      status: 'pending',
      date: '2026-11-25',
    },
  ]);

  // Aggregate Metrics
  const metrics = useMemo(() => {
    let totalAssigned = 0;
    let totalPaid = 0;
    let totalOutstanding = 0;
    let totalOverdue = 0;

    studentAccounts.forEach((acc) => {
      totalAssigned += acc.total_fee;
      totalPaid += acc.total_paid;
      totalOutstanding += acc.balance_due;
      totalOverdue += acc.overdue_amount;
    });

    const percent = totalAssigned > 0 ? ((totalPaid / totalAssigned) * 100).toFixed(1) : 0;

    return {
      totalAssigned,
      totalPaid,
      totalOutstanding,
      totalOverdue,
      collectionPercentage: percent,
      pendingOffline: offlineQueue.filter((q) => q.status === 'pending_verification').length,
      openRefunds: refunds.filter((r) => r.status === 'pending').length,
    };
  }, [studentAccounts, offlineQueue, refunds]);

  // Selected Student Details
  const currentStudent = useMemo(() => {
    return studentAccounts.find((s) => s.student_id === selectedStudentId) || studentAccounts[0];
  }, [studentAccounts, selectedStudentId]);

  // Filtered Ledger
  const currentLedger = useMemo(() => {
    return ledgerEntries.filter((l) => l.student_id === selectedStudentId);
  }, [ledgerEntries, selectedStudentId]);

  // Toast auto-clear
  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // 1. Simulate Razorpay Online Payment
  const handleRazorpayPayment = () => {
    const amt = Number(paymentAmount);
    if (!amt || amt <= 0) {
      showToast('Please enter a valid payment amount.', 'danger');
      return;
    }

    const receiptNum = `REC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const txnRef = `TXN-RZP-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;

    // Update student account
    setStudentAccounts((prev) =>
      prev.map((acc) => {
        if (acc.student_id === currentStudent.student_id) {
          const newPaid = acc.total_paid + amt;
          const newBalance = Math.max(0, acc.balance_due - amt);
          const updatedInstallments = acc.installments.map((inst) => {
            if (inst.id === Number(selectedInstallmentId)) {
              return { ...inst, paid_amount: inst.paid_amount + amt, balance_amount: Math.max(0, inst.balance_amount - amt), status: inst.balance_amount - amt <= 0 ? 'paid' : 'partially_paid' };
            }
            return inst;
          });
          return {
            ...acc,
            total_paid: newPaid,
            balance_due: newBalance,
            overdue_amount: Math.max(0, acc.overdue_amount - amt),
            status: newBalance <= 0 ? 'paid' : 'partially_paid',
            installments: updatedInstallments,
          };
        }
        return acc;
      })
    );

    // Add ledger entry
    setLedgerEntries((prev) => [
      ...prev,
      {
        id: `led-${Date.now()}`,
        student_id: currentStudent.student_id,
        entry_type: 'payment_received',
        debit: 0.00,
        credit: amt,
        running_balance: Math.max(0, currentStudent.balance_due - amt),
        description: `Payment received via Razorpay UPI (Receipt: ${receiptNum}, Ref: ${txnRef})`,
        date: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
    ]);

    // Create receipt
    const newReceipt = {
      id: `rec-${Date.now()}`,
      receipt_number: receiptNum,
      student_id: currentStudent.student_id,
      student_name: currentStudent.student_name,
      roll_number: currentStudent.roll_number,
      admission_number: currentStudent.admission_number,
      branch_name: currentStudent.branch_name,
      year_name: currentStudent.year_name,
      receipt_date: new Date().toISOString().replace('T', ' ').slice(0, 16),
      amount_paid: amt,
      payment_method: 'Online (Razorpay UPI)',
      transaction_reference: txnRef,
      fee_installment_name: '2nd Installment (Midterm)',
      balance_remaining: Math.max(0, currentStudent.balance_due - amt),
    };
    setReceipts((prev) => [newReceipt, ...prev]);

    setIsPayModalOpen(false);
    showToast(`Payment of ${formatCurrency(amt)} verified successfully! Receipt ${receiptNum} issued.`, 'success');
  };

  // 2. Submit Offline Payment Record
  const handleOfflineSubmission = () => {
    const amt = Number(paymentAmount);
    if (!amt || amt <= 0) {
      showToast('Valid payment amount required.', 'danger');
      return;
    }

    const newSub = {
      id: `off-${Date.now()}`,
      student_id: currentStudent.student_id,
      student_name: currentStudent.student_name,
      amount: amt,
      payment_method: offlineMethod.toUpperCase(),
      reference_number: offlineReference || `REF-${Math.floor(100000 + Math.random() * 900000)}`,
      bank_name: offlineBank || 'State Bank of India',
      cheque_date: new Date().toISOString().slice(0, 10),
      submitted_by: 'Cashier Desk',
      status: 'pending_verification',
      date: new Date().toISOString().replace('T', ' ').slice(0, 16),
    };

    setOfflineQueue((prev) => [newSub, ...prev]);
    setIsOfflineModalOpen(false);
    showToast(`Offline payment of ${formatCurrency(amt)} submitted for accountant verification.`, 'info');
  };

  // 3. Verify Offline Payment (Accountant action)
  const handleVerifyOfflinePayment = (item) => {
    setOfflineQueue((prev) =>
      prev.map((q) => (q.id === item.id ? { ...q, status: 'verified' } : q))
    );

    const receiptNum = `REC-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Update student account
    setStudentAccounts((prev) =>
      prev.map((acc) => {
        if (acc.student_id === item.student_id) {
          const newPaid = acc.total_paid + item.amount;
          const newBalance = Math.max(0, acc.balance_due - item.amount);
          return {
            ...acc,
            total_paid: newPaid,
            balance_due: newBalance,
            overdue_amount: Math.max(0, acc.overdue_amount - item.amount),
            status: newBalance <= 0 ? 'paid' : 'partially_paid',
          };
        }
        return acc;
      })
    );

    // Ledger entry
    setLedgerEntries((prev) => [
      ...prev,
      {
        id: `led-${Date.now()}`,
        student_id: item.student_id,
        entry_type: 'payment_received',
        debit: 0.00,
        credit: item.amount,
        running_balance: 0.00,
        description: `Offline Payment Verified (${item.payment_method}) - Ref: ${item.reference_number}`,
        date: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
    ]);

    // Receipt
    const newReceipt = {
      id: `rec-${Date.now()}`,
      receipt_number: receiptNum,
      student_id: item.student_id,
      student_name: item.student_name,
      roll_number: '2026-MPC-001',
      admission_number: 'ADM-2026-0881',
      branch_name: 'MPC',
      year_name: '1st Year',
      receipt_date: new Date().toISOString().replace('T', ' ').slice(0, 16),
      amount_paid: item.amount,
      payment_method: `Offline (${item.payment_method})`,
      transaction_reference: item.reference_number,
      fee_installment_name: 'Installment Settlement',
      balance_remaining: 18600.00,
    };
    setReceipts((prev) => [newReceipt, ...prev]);

    showToast(`Payment ${item.reference_number} verified! Receipt ${receiptNum} issued.`, 'success');
  };

  // 4. Concession Application
  const handleApplyConcession = () => {
    const amt = Number(concessionAmount);
    if (!amt || !concessionReason) {
      showToast('Amount and justification are required.', 'danger');
      return;
    }

    const newCon = {
      id: `con-${Date.now()}`,
      student_id: currentStudent.student_id,
      student_name: currentStudent.student_name,
      concession_name: 'Special Merit Concession',
      amount: amt,
      reason: concessionReason,
      status: 'pending',
      date: new Date().toISOString().slice(0, 10),
    };

    setConcessions((prev) => [newCon, ...prev]);
    setIsConcessionModalOpen(false);
    showToast(`Concession request of ${formatCurrency(amt)} submitted for Principal review.`, 'info');
  };

  // 5. Approve Concession
  const handleApproveConcession = (con) => {
    setConcessions((prev) =>
      prev.map((c) => (c.id === con.id ? { ...c, status: 'approved' } : c))
    );

    setStudentAccounts((prev) =>
      prev.map((acc) => {
        if (acc.student_id === con.student_id) {
          const newConcession = acc.concession_amount + con.amount;
          const newNetPayable = acc.net_payable - con.amount;
          const newBalance = Math.max(0, acc.balance_due - con.amount);
          return {
            ...acc,
            concession_amount: newConcession,
            net_payable: newNetPayable,
            balance_due: newBalance,
            status: newBalance <= 0 ? 'paid' : acc.status,
          };
        }
        return acc;
      })
    );

    setLedgerEntries((prev) => [
      ...prev,
      {
        id: `led-${Date.now()}`,
        student_id: con.student_id,
        entry_type: 'concession_applied',
        debit: 0.00,
        credit: con.amount,
        running_balance: 0.00,
        description: `Approved Concession Credited: ${con.concession_name} - ${con.reason}`,
        date: new Date().toISOString().replace('T', ' ').slice(0, 16),
      },
    ]);

    showToast(`Concession ${formatCurrency(con.amount)} approved and credited to student ledger.`, 'success');
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Toast Notification Banner */}
      {notification && (
        <div
          className={`fixed top-4 right-4 z-50 flex items-center gap-3 px-5 py-3 rounded-xl shadow-2xl transition-all duration-300 ${
            notification.type === 'danger'
              ? 'bg-rose-600 text-white'
              : notification.type === 'info'
              ? 'bg-amber-600 text-white'
              : 'bg-emerald-600 text-white'
          }`}
        >
          <CheckCircle2 className="w-5 h-5" />
          <span className="text-sm font-semibold tracking-wide">{notification.message}</span>
        </div>
      )}

      {/* Header Banner */}
      <PageHeader
        title="College Fee Management & Financial Operations"
        subtitle="Comprehensive fee structures, student ledgers, Razorpay online gateway, offline cashier verifications, receipts & scholarship concessions."
        actions={
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-neutral-500 uppercase tracking-wider">Role View:</span>
            <select
              value={rolePerspective}
              onChange={(e) => setRolePerspective(e.target.value)}
              className="text-xs font-semibold bg-white border border-neutral-300 rounded-lg px-3 py-1.5 shadow-sm text-neutral-800 focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="admin">Principal / Admin</option>
              <option value="accountant">Accountant / Cashier</option>
              <option value="student">Student Portal</option>
              <option value="parent">Parent Portal</option>
            </select>
          </div>
        }
      />

      {/* Executive Financial Metrics */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <Card className="p-4 border-l-4 border-l-primary-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Total Assigned</span>
            <Building className="w-4 h-4 text-primary-500" />
          </div>
          <p className="text-lg font-bold text-neutral-900">{formatCurrency(metrics.totalAssigned)}</p>
          <span className="text-[11px] text-neutral-500">Annual Academic Fees</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-emerald-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Total Collected</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="text-lg font-bold text-emerald-700">{formatCurrency(metrics.totalPaid)}</p>
          <span className="text-[11px] text-emerald-600 font-semibold">{metrics.collectionPercentage}% Realized</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-amber-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Outstanding Due</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-lg font-bold text-amber-700">{formatCurrency(metrics.totalOutstanding)}</p>
          <span className="text-[11px] text-amber-600">Pending Installments</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-rose-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Overdue Balance</span>
            <AlertCircle className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-lg font-bold text-rose-700">{formatCurrency(metrics.totalOverdue)}</p>
          <span className="text-[11px] text-rose-600 font-medium">Late Grace Expired</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-cyan-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Offline Queue</span>
            <Banknote className="w-4 h-4 text-cyan-500" />
          </div>
          <p className="text-lg font-bold text-cyan-800">{metrics.pendingOffline}</p>
          <span className="text-[11px] text-neutral-500">Pending Verification</span>
        </Card>

        <Card className="p-4 border-l-4 border-l-purple-500">
          <div className="flex items-center justify-between text-neutral-500 mb-1">
            <span className="text-xs font-semibold uppercase">Refund Requests</span>
            <RefreshCw className="w-4 h-4 text-purple-500" />
          </div>
          <p className="text-lg font-bold text-purple-800">{metrics.openRefunds}</p>
          <span className="text-[11px] text-neutral-500">Authorization Needed</span>
        </Card>
      </div>

      {/* Navigation Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={setActiveTab}
        tabs={[
          { id: 'structures', label: 'Fee Structures & Heads', icon: Building },
          { id: 'accounts', label: 'Student Accounts & Ledgers', icon: UserCheck },
          { id: 'payments', label: 'Online & Cashier Payments', icon: CreditCard },
          { id: 'receipts', label: 'Official Receipts', icon: Receipt },
          { id: 'concessions', label: 'Scholarships & Refunds', icon: Award },
        ]}
      />

      {/* ================================================================= */}
      {/* TAB 1: FEE STRUCTURES & CONFIGURABLE HEADS                       */}
      {/* ================================================================= */}
      {activeTab === 'structures' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Configured Academic Fee Structures</h2>
              <p className="text-sm text-neutral-600">Standardized collegiate fee packages per stream, year, and student category.</p>
            </div>
            <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
              Create New Structure
            </Button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {feeStructures.map((fs) => (
              <Card key={fs.id} className="p-5 flex flex-col justify-between hover:shadow-md transition-shadow">
                <div>
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <Badge variant="primary" size="sm">{fs.branch} — {fs.year}</Badge>
                      <h3 className="text-base font-bold text-neutral-900 mt-1">{fs.name}</h3>
                      <p className="text-xs text-neutral-500 font-mono">{fs.code}</p>
                    </div>
                    <span className="text-xl font-extrabold text-primary-700">{formatCurrency(fs.total_amount)}</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 py-3 my-2 border-y border-neutral-100 text-xs">
                    <div>
                      <span className="text-neutral-500">Installments:</span>
                      <p className="font-semibold text-neutral-800">{fs.installments_allowed} Cycles (40% / 30% / 30%)</p>
                    </div>
                    <div>
                      <span className="text-neutral-500">Target Category:</span>
                      <p className="font-semibold text-neutral-800">{fs.category} Admissions</p>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-neutral-500">{fs.active_students} Students Enrolled</span>
                  <Button variant="outline" size="sm">
                    View Fee Heads Breakdown
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          {/* Configurable Fee Heads Catalog */}
          <Card className="p-6">
            <h3 className="text-base font-bold text-neutral-900 mb-3 flex items-center gap-2">
              <Building className="w-4 h-4 text-primary-600" />
              Configurable Institutional Fee Heads (Tuition, Lab, Transport & Hostel)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {feeHeads.map((head) => (
                <div key={head.id} className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 flex items-center justify-between">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs font-bold text-neutral-900">{head.name}</p>
                      {head.is_mandatory ? (
                        <Badge variant="secondary" size="xs">Mandatory</Badge>
                      ) : (
                        <Badge variant="warning" size="xs">Optional</Badge>
                      )}
                    </div>
                    <span className="text-[11px] text-neutral-500 font-mono">{head.code}</span>
                  </div>
                  <span className="text-xs font-bold text-neutral-800">{formatCurrency(head.default_amount)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 2: STUDENT FEE ACCOUNTS & CHRONOLOGICAL LEDGERS              */}
      {/* ================================================================= */}
      {activeTab === 'accounts' && (
        <div className="space-y-6">
          {/* Student Selector Banner */}
          <Card className="p-4 bg-gradient-to-r from-primary-900 to-primary-800 text-white">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white/10 border border-white/20 flex items-center justify-center font-bold text-lg">
                  {currentStudent.student_name[0]}
                </div>
                <div>
                  <h3 className="text-lg font-bold">{currentStudent.student_name}</h3>
                  <p className="text-xs text-primary-200 font-mono">
                    Roll: {currentStudent.roll_number} | Admission: {currentStudent.admission_number} | {currentStudent.branch_name} ({currentStudent.year_name})
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="bg-white/10 border border-white/20 rounded-lg px-3 py-1.5 text-xs font-semibold text-white focus:outline-none"
                >
                  {studentAccounts.map((s) => (
                    <option key={s.student_id} value={s.student_id} className="text-neutral-900">
                      {s.student_name} ({s.roll_number})
                    </option>
                  ))}
                </select>

                <Button
                  variant="accent"
                  size="sm"
                  onClick={() => setIsPayModalOpen(true)}
                  icon={<CreditCard className="w-3.5 h-3.5" />}
                >
                  Pay Online (Razorpay)
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-white/10 text-white hover:bg-white/20"
                  onClick={() => setIsOfflineModalOpen(true)}
                  icon={<Banknote className="w-3.5 h-3.5" />}
                >
                  Record Offline
                </Button>
              </div>
            </div>
          </Card>

          {/* Account Balances Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="p-4 text-center">
              <span className="text-xs text-neutral-500 font-medium">Net Payable</span>
              <p className="text-lg font-extrabold text-neutral-900">{formatCurrency(currentStudent.net_payable)}</p>
              <span className="text-[11px] text-neutral-400">Total Fee - Concessions</span>
            </Card>

            <Card className="p-4 text-center">
              <span className="text-xs text-neutral-500 font-medium">Total Paid</span>
              <p className="text-lg font-extrabold text-emerald-600">{formatCurrency(currentStudent.total_paid)}</p>
              <span className="text-[11px] text-emerald-600 font-semibold">Cleared Receipts</span>
            </Card>

            <Card className="p-4 text-center">
              <span className="text-xs text-neutral-500 font-medium">Balance Due</span>
              <p className="text-lg font-extrabold text-amber-600">{formatCurrency(currentStudent.balance_due)}</p>
              <span className="text-[11px] text-amber-600">Pending Installments</span>
            </Card>

            <Card className="p-4 text-center">
              <span className="text-xs text-neutral-500 font-medium">Overdue Dues</span>
              <p className="text-lg font-extrabold text-rose-600">{formatCurrency(currentStudent.overdue_amount)}</p>
              <span className="text-[11px] text-rose-600">Late Fee Applicable</span>
            </Card>
          </div>

          {/* Installment Breakdown */}
          <Card className="p-6">
            <h3 className="text-base font-bold text-neutral-900 mb-4 flex items-center justify-between">
              <span>Installment Schedules & Grace Deadlines</span>
              <Badge variant={currentStudent.balance_due <= 0 ? 'success' : 'warning'}>
                {currentStudent.status.toUpperCase()}
              </Badge>
            </h3>

            <div className="space-y-3">
              {currentStudent.installments.map((inst) => (
                <div
                  key={inst.id}
                  className="p-4 rounded-xl border border-neutral-200 bg-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-neutral-900">{inst.installment_name}</span>
                      <Badge
                        variant={
                          inst.status === 'paid'
                            ? 'success'
                            : inst.status === 'overdue'
                            ? 'danger'
                            : 'warning'
                        }
                        size="xs"
                      >
                        {inst.status.toUpperCase()}
                      </Badge>
                    </div>
                    <span className="text-xs text-neutral-500">Due Date: {inst.due_date} (7-Day Grace Period)</span>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <p className="text-sm font-bold text-neutral-900">{formatCurrency(inst.amount)}</p>
                      <span className="text-xs text-neutral-500">
                        Paid: {formatCurrency(inst.paid_amount)} | Balance: {formatCurrency(inst.balance_amount)}
                      </span>
                    </div>

                    {inst.balance_amount > 0 && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          setSelectedInstallmentId(inst.id.toString());
                          setPaymentAmount(inst.balance_amount.toString());
                          setIsPayModalOpen(true);
                        }}
                      >
                        Pay Now
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Immutable Student Financial Ledger */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-neutral-900">Student Fee Account Ledger</h3>
                <p className="text-xs text-neutral-500">Chronological immutable audit log of all financial assignments, payments, and credits.</p>
              </div>
              <Button variant="outline" size="sm" icon={<Printer className="w-3.5 h-3.5" />}>
                Export Ledger (PDF)
              </Button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-100 text-neutral-700 font-semibold border-b border-neutral-200">
                    <th className="py-2.5 px-3">Date & Time</th>
                    <th className="py-2.5 px-3">Transaction Description</th>
                    <th className="py-2.5 px-3 text-right">Debit (+)</th>
                    <th className="py-2.5 px-3 text-right">Credit (-)</th>
                    <th className="py-2.5 px-3 text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {currentLedger.map((entry) => (
                    <tr key={entry.id} className="hover:bg-neutral-50">
                      <td className="py-2.5 px-3 font-mono text-neutral-500">{entry.date}</td>
                      <td className="py-2.5 px-3 font-medium text-neutral-800">{entry.description}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600">
                        {entry.debit > 0 ? formatCurrency(entry.debit) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-600">
                        {entry.credit > 0 ? formatCurrency(entry.credit) : '—'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-neutral-900">
                        {formatCurrency(entry.running_balance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 3: ONLINE & CASHIER PAYMENTS                                */}
      {/* ================================================================= */}
      {activeTab === 'payments' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Razorpay Online Simulator */}
            <Card className="p-6 border-t-4 border-t-accent-500">
              <div className="flex items-center gap-2 mb-3">
                <CreditCard className="w-5 h-5 text-accent-600" />
                <h3 className="text-base font-bold text-neutral-900">Razorpay Online Payment Portal</h3>
              </div>
              <p className="text-xs text-neutral-600 mb-4">
                Instant UPI, NetBanking, Credit/Debit card clearance with cryptographic HMAC SHA-256 signature verification.
              </p>

              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Select Candidate Account</label>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full text-xs border border-neutral-300 rounded-lg px-3 py-2 text-neutral-800"
                  >
                    {studentAccounts.map((s) => (
                      <option key={s.student_id} value={s.student_id}>
                        {s.student_name} — Balance: {formatCurrency(s.balance_due)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Payable Installment</label>
                  <select
                    value={selectedInstallmentId}
                    onChange={(e) => setSelectedInstallmentId(e.target.value)}
                    className="w-full text-xs border border-neutral-300 rounded-lg px-3 py-2 text-neutral-800"
                  >
                    {currentStudent.installments.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.installment_name} ({formatCurrency(i.balance_amount)} due)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Payment Amount (₹)</label>
                  <Input
                    type="number"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                  />
                </div>

                <Button
                  variant="accent"
                  className="w-full justify-center"
                  onClick={handleRazorpayPayment}
                  icon={<ShieldCheck className="w-4 h-4" />}
                >
                  Pay via Razorpay (Simulation)
                </Button>
              </div>
            </Card>

            {/* Offline Cashier Payment Desk */}
            <Card className="p-6 border-t-4 border-t-primary-600">
              <div className="flex items-center gap-2 mb-3">
                <Banknote className="w-5 h-5 text-primary-600" />
                <h3 className="text-base font-bold text-neutral-900">Cashier & Offline Payment Desk</h3>
              </div>
              <p className="text-xs text-neutral-600 mb-4">
                Record physical cash, cheque, bank drafts, or RTGS bank slips with dual-role verification.
              </p>

              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">Payment Mode</label>
                    <select
                      value={offlineMethod}
                      onChange={(e) => setOfflineMethod(e.target.value)}
                      className="w-full text-xs border border-neutral-300 rounded-lg px-3 py-2 text-neutral-800"
                    >
                      <option value="cash">Cash</option>
                      <option value="cheque">Bank Cheque</option>
                      <option value="demand_draft">Demand Draft</option>
                      <option value="bank_transfer">NEFT / RTGS</option>
                      <option value="upi">Manual UPI Slip</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-neutral-700 block mb-1">Amount (₹)</label>
                    <Input
                      type="number"
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Reference / Cheque Number</label>
                  <Input
                    placeholder="e.g. CHQ-991204 or UTR-SBI-88192"
                    value={offlineReference}
                    onChange={(e) => setOfflineReference(e.target.value)}
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-neutral-700 block mb-1">Issuing Bank</label>
                  <Input
                    placeholder="e.g. State Bank of India, HDFC Bank"
                    value={offlineBank}
                    onChange={(e) => setOfflineBank(e.target.value)}
                  />
                </div>

                <Button
                  variant="primary"
                  className="w-full justify-center"
                  onClick={handleOfflineSubmission}
                  icon={<Send className="w-4 h-4" />}
                >
                  Submit for Accountant Clearance
                </Button>
              </div>
            </Card>
          </div>

          {/* Pending Offline Verification Queue (Accountant Role) */}
          <Card className="p-6">
            <h3 className="text-base font-bold text-neutral-900 mb-2 flex items-center justify-between">
              <span>Accountant Verification Queue ({offlineQueue.filter((q) => q.status === 'pending_verification').length} Pending)</span>
              <Badge variant="warning">Cashier Submissions</Badge>
            </h3>
            <p className="text-xs text-neutral-500 mb-4">Authorizing releases cleared receipts and updates the immutable general ledger.</p>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-neutral-100 text-neutral-700 font-semibold border-b border-neutral-200">
                    <th className="py-2 px-3">Timestamp</th>
                    <th className="py-2 px-3">Student Name</th>
                    <th className="py-2 px-3">Mode</th>
                    <th className="py-2 px-3">Reference / Cheque</th>
                    <th className="py-2 px-3">Bank</th>
                    <th className="py-2 px-3 text-right">Amount</th>
                    <th className="py-2 px-3 text-center">Status</th>
                    <th className="py-2 px-3 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {offlineQueue.map((item) => (
                    <tr key={item.id} className="hover:bg-neutral-50">
                      <td className="py-2.5 px-3 text-neutral-500 font-mono">{item.date}</td>
                      <td className="py-2.5 px-3 font-semibold text-neutral-900">{item.student_name}</td>
                      <td className="py-2.5 px-3">
                        <Badge variant="secondary" size="xs">{item.payment_method}</Badge>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-neutral-700">{item.reference_number}</td>
                      <td className="py-2.5 px-3 text-neutral-600">{item.bank_name}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-neutral-900">
                        {formatCurrency(item.amount)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <Badge variant={item.status === 'verified' ? 'success' : 'warning'} size="xs">
                          {item.status.toUpperCase()}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {item.status === 'pending_verification' ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <Button
                              size="xs"
                              variant="success"
                              onClick={() => handleVerifyOfflinePayment(item)}
                              icon={<Check className="w-3 h-3" />}
                            >
                              Verify
                            </Button>
                            <Button size="xs" variant="danger" icon={<X className="w-3 h-3" />}>
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-emerald-600 font-semibold">Cleared</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 4: OFFICIAL PAYMENT RECEIPTS                                */}
      {/* ================================================================= */}
      {activeTab === 'receipts' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-neutral-900">Payment Receipts Registry</h2>
              <p className="text-sm text-neutral-600">Official digitally signed institutional receipts with QR validation.</p>
            </div>
            <Input
              placeholder="Search receipt number or student..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-64"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {receipts.map((rec) => (
              <Card key={rec.id} className="p-5 border-t-2 border-t-primary-500 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <span className="text-[11px] font-mono text-primary-700 bg-primary-50 px-2 py-0.5 rounded font-bold">
                      {rec.receipt_number}
                    </span>
                    <h3 className="text-base font-bold text-neutral-900 mt-1">{rec.student_name}</h3>
                    <p className="text-xs text-neutral-500 font-mono">Admission: {rec.admission_number}</p>
                  </div>
                  <Badge variant="success" size="xs">Verified</Badge>
                </div>

                <div className="py-2.5 my-2 border-y border-neutral-100 text-xs space-y-1">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Amount Paid:</span>
                    <span className="font-bold text-neutral-900">{formatCurrency(rec.amount_paid)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Payment Mode:</span>
                    <span className="font-medium text-neutral-800">{rec.payment_method}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Date:</span>
                    <span className="text-neutral-600">{rec.receipt_date}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Balance Remaining:</span>
                    <span className="font-bold text-amber-700">{formatCurrency(rec.balance_remaining)}</span>
                  </div>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  className="w-full justify-center"
                  icon={<Eye className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setActiveReceipt(rec);
                    setIsReceiptModalOpen(true);
                  }}
                >
                  View Official Receipt
                </Button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* TAB 5: SCHOLARSHIPS, CONCESSIONS & REFUNDS                      */}
      {/* ================================================================= */}
      {activeTab === 'concessions' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Concession Requests */}
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-neutral-900">Scholarships & Fee Concessions</h3>
                  <p className="text-xs text-neutral-500">Merit waivers, government assistance, and management-approved discounts.</p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setIsConcessionModalOpen(true)}
                >
                  Apply Concession
                </Button>
              </div>

              <div className="space-y-3">
                {concessions.map((con) => (
                  <div key={con.id} className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-neutral-900">{con.student_name}</span>
                        <Badge variant={con.status === 'approved' ? 'success' : 'warning'} size="xs">
                          {con.status.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="text-xs font-semibold text-primary-700">{con.concession_name}</p>
                      <span className="text-[11px] text-neutral-500">{con.reason}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-neutral-900">{formatCurrency(con.amount)}</span>
                      {con.status === 'pending' && (
                        <Button
                          size="xs"
                          variant="success"
                          onClick={() => handleApproveConcession(con)}
                          icon={<Check className="w-3 h-3" />}
                        >
                          Approve
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Refunds & Adjustments */}
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-neutral-900">Fee Refunds & Excess Adjustments</h3>
                  <p className="text-xs text-neutral-500">Duplicate charge reversals, excess deposit disbursements, and cancellations.</p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => setIsRefundModalOpen(true)}
                >
                  Request Refund
                </Button>
              </div>

              <div className="space-y-3">
                {refunds.map((ref) => (
                  <div key={ref.id} className="p-3.5 rounded-xl border border-neutral-200 bg-neutral-50 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-neutral-900">{ref.student_name}</span>
                        <Badge variant={ref.status === 'approved' ? 'success' : 'warning'} size="xs">
                          {ref.status.toUpperCase()}
                        </Badge>
                      </div>
                      <p className="text-xs text-neutral-500 font-mono">{ref.refund_number}</p>
                      <span className="text-[11px] text-neutral-600">{ref.reason}</span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-sm font-bold text-rose-700">{formatCurrency(ref.requested_amount)}</span>
                      {ref.status === 'pending' && (
                        <Button
                          size="xs"
                          variant="primary"
                          onClick={() => {
                            setRefunds((prev) =>
                              prev.map((r) => (r.id === ref.id ? { ...r, status: 'approved' } : r))
                            );
                            showToast(`Refund of ${formatCurrency(ref.requested_amount)} approved!`, 'success');
                          }}
                        >
                          Approve Refund
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* ================================================================= */}
      {/* MODAL: OFFICIAL PRINTABLE RECEIPT                                */}
      {/* ================================================================= */}
      {activeReceipt && (
        <Modal
          isOpen={isReceiptModalOpen}
          onClose={() => setIsReceiptModalOpen(false)}
          title="Official Collegiate Fee Payment Receipt"
          size="lg"
        >
          <div className="p-6 border-4 border-double border-neutral-300 rounded-xl bg-white space-y-4">
            {/* College Header */}
            <div className="text-center pb-3 border-b-2 border-neutral-300">
              <h2 className="text-lg font-black tracking-wide text-primary-950 uppercase">
                INTERMEDIATE COMPREHENSIVE DEGREE COLLEGE
              </h2>
              <p className="text-xs text-neutral-600 font-medium">Affiliated to State Board of Intermediate Education</p>
              <p className="text-[11px] text-neutral-500">Campus: Knowledge Boulevard, Jubilee Enclave | Tel: (040) 2891-0022</p>
              <div className="inline-block bg-primary-100 text-primary-900 text-xs font-bold px-4 py-1 rounded-full mt-2">
                OFFICIAL PAYMENT RECEIPT
              </div>
            </div>

            {/* Receipt & Student Details */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div>
                <p><span className="text-neutral-500">Receipt No:</span> <strong className="font-mono">{activeReceipt.receipt_number}</strong></p>
                <p><span className="text-neutral-500">Student Name:</span> <strong>{activeReceipt.student_name}</strong></p>
                <p><span className="text-neutral-500">Admission No:</span> <strong className="font-mono">{activeReceipt.admission_number}</strong></p>
              </div>
              <div className="text-right">
                <p><span className="text-neutral-500">Date:</span> <strong>{activeReceipt.receipt_date}</strong></p>
                <p><span className="text-neutral-500">Course / Branch:</span> <strong>{activeReceipt.branch_name} ({activeReceipt.year_name})</strong></p>
                <p><span className="text-neutral-500">Payment Mode:</span> <strong>{activeReceipt.payment_method}</strong></p>
              </div>
            </div>

            {/* Payment Summary Table */}
            <table className="w-full text-xs border border-neutral-300">
              <thead className="bg-neutral-100">
                <tr>
                  <th className="p-2 text-left border-r border-neutral-300">Fee Particulars</th>
                  <th className="p-2 text-right">Amount (INR)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="p-2 border-r border-neutral-300 font-medium">
                    {activeReceipt.fee_installment_name} (Tuition, Lab & Academic Services)
                  </td>
                  <td className="p-2 text-right font-mono font-bold">{formatCurrency(activeReceipt.amount_paid)}</td>
                </tr>
                <tr className="bg-neutral-50 font-bold border-t border-neutral-300">
                  <td className="p-2 border-r border-neutral-300">Total Cleared Amount:</td>
                  <td className="p-2 text-right font-mono text-emerald-700">{formatCurrency(activeReceipt.amount_paid)}</td>
                </tr>
              </tbody>
            </table>

            {/* Balance Remaining & Signatures */}
            <div className="flex items-center justify-between text-xs pt-2">
              <div>
                <p className="text-neutral-500">Balance Remaining for Year: <strong>{formatCurrency(activeReceipt.balance_remaining)}</strong></p>
                <p className="text-[10px] text-neutral-400">Transaction Ref: {activeReceipt.transaction_reference}</p>
              </div>
              <div className="text-center">
                <div className="w-32 border-b border-neutral-400 mb-1"></div>
                <span className="text-[10px] text-neutral-500 uppercase tracking-wider font-semibold">Authorized Signatory</span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2 pt-4 border-t border-neutral-200">
              <Button
                variant="outline"
                size="sm"
                icon={<Printer className="w-3.5 h-3.5" />}
                onClick={() => window.print()}
              >
                Print Receipt
              </Button>
              <Button
                variant="primary"
                size="sm"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={() => {
                  showToast('PDF downloaded successfully.', 'success');
                  setIsReceiptModalOpen(false);
                }}
              >
                Download PDF
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* ================================================================= */}
      {/* MODAL: APPLY CONCESSION                                          */}
      {/* ================================================================= */}
      <Modal
        isOpen={isConcessionModalOpen}
        onClose={() => setIsConcessionModalOpen(false)}
        title="Apply Fee Concession or Scholarship"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-neutral-700 block mb-1">Student</label>
            <p className="text-sm font-bold text-neutral-900">{currentStudent.student_name} ({currentStudent.roll_number})</p>
          </div>

          <div>
            <label className="text-xs font-semibold text-neutral-700 block mb-1">Concession Amount (₹)</label>
            <Input
              type="number"
              value={concessionAmount}
              onChange={(e) => setConcessionAmount(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-neutral-700 block mb-1">Justification Reason</label>
            <textarea
              rows={3}
              className="w-full text-xs border border-neutral-300 rounded-lg p-2.5 text-neutral-800"
              placeholder="Provide academic standing, merit ranking, or financial necessity..."
              value={concessionReason}
              onChange={(e) => setConcessionReason(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsConcessionModalOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" size="sm" onClick={handleApplyConcession}>
              Submit Request
            </Button>
          </div>
        </div>
      </Modal>

      {/* ================================================================= */}
      {/* MODAL: REQUEST REFUND                                            */}
      {/* ================================================================= */}
      <Modal
        isOpen={isRefundModalOpen}
        onClose={() => setIsRefundModalOpen(false)}
        title="Request Fee Refund / Deposit Return"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-neutral-700 block mb-1">Refund Amount (₹)</label>
            <Input
              type="number"
              value={refundAmount}
              onChange={(e) => setRefundAmount(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-neutral-700 block mb-1">Reason for Refund</label>
            <textarea
              rows={3}
              className="w-full text-xs border border-neutral-300 rounded-lg p-2.5 text-neutral-800"
              placeholder="State reason (duplicate payment, transport cancellation, caution deposit return)..."
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" size="sm" onClick={() => setIsRefundModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (!refundAmount || !refundReason) {
                  showToast('Amount and reason required.', 'danger');
                  return;
                }
                setRefunds((prev) => [
                  ...prev,
                  {
                    id: `ref-${Date.now()}`,
                    refund_number: `REF-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`,
                    student_id: currentStudent.student_id,
                    student_name: currentStudent.student_name,
                    requested_amount: Number(refundAmount),
                    reason: refundReason,
                    status: 'pending',
                    date: new Date().toISOString().slice(0, 10),
                  },
                ]);
                setIsRefundModalOpen(false);
                showToast(`Refund request of ${formatCurrency(refundAmount)} logged.`, 'info');
              }}
            >
              Submit Refund Request
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
