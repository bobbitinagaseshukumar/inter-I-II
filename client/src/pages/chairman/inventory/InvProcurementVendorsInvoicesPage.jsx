import React, { useState, useEffect, useCallback } from 'react';
import { CreditCard, FileCheck, DollarSign } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function InvProcurementVendorsInvoicesPage({ mode = 'purchase-requests' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ vendors: [], departments: [], categories: [] });
  const [prs, setPrs] = useState([]);
  const [pos, setPos] = useState([]);
  const [invoices, setInvoices] = useState([]);

  const [vendorForm, setVendorForm] = useState({ vendor_name: '', vendor_type: 'Equipment Supplier', contact_person: '', phone: '', tax_gst_number: '' });
  const [prForm, setPrForm] = useState({ item_name: '', quantity: 5, estimated_unit_cost: 1200, priority: 'normal', department_id: '', preferred_vendor_id: '', reason: '' });
  const [poForm, setPoForm] = useState({ purchase_request_id: '', vendor_id: '', item_name: '', ordered_qty: 5, unit_price: 1200, tax_amount: 0 });
  const [grnForm, setGrnForm] = useState({ purchase_order_id: '', delivery_reference: '', received_qty: 5, accepted_qty: 5, damaged_qty: 0 });
  const [invForm, setInvForm] = useState({ vendor_id: '', invoice_number: '', purchase_order_id: '', subtotal: 6000, tax_amount: 0, create_expense_request: true });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, prRes, poRes, inRes] = await Promise.all([
        apiClient.get('/inventory/v2/reference-options'),
        apiClient.get('/inventory/v2/purchase-requests'),
        apiClient.get('/inventory/v2/purchase-orders'),
        apiClient.get('/inventory/v2/invoices'),
      ]);
      const rf = rfRes.data?.data || { vendors: [], departments: [] };
      const poList = poRes.data?.data || [];
      setRefs(rf);
      setPrs(prRes.data?.data || []);
      setPos(poList);
      setInvoices(inRes.data?.data || []);
      const firstV = rf.vendors?.[0]?.id || '';
      setPrForm((p) => ({ ...p, preferred_vendor_id: p.preferred_vendor_id || firstV }));
      setPoForm((p) => ({ ...p, vendor_id: p.vendor_id || firstV }));
      setGrnForm((p) => ({ ...p, purchase_order_id: p.purchase_order_id || poList[0]?.id || '' }));
      setInvForm((p) => ({ ...p, vendor_id: p.vendor_id || firstV, purchase_order_id: p.purchase_order_id || poList[0]?.id || '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load procurement & vendor ledgers');
    }
  }, [toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const submitVendor = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/vendors', vendorForm);
      toast?.success('Vendor added to canonical supplier directory.');
      setVendorForm({ vendor_name: '', vendor_type: 'Equipment Supplier', contact_person: '', phone: '', tax_gst_number: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save vendor');
    }
  };

  const submitPR = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/purchase-requests', {
        ...prForm,
        department_id: prForm.department_id || null,
        preferred_vendor_id: prForm.preferred_vendor_id || null,
      });
      toast?.success('Purchase requisition submitted.');
      setPrForm((p) => ({ ...p, item_name: '', reason: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not submit purchase request');
    }
  };

  const decidePR = async (id, decision) => {
    try {
      await apiClient.patch(`/inventory/v2/purchase-requests/${id}/decision`, { decision });
      toast?.success(`Purchase request ${decision}.`);
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Purchase approval blocked');
    }
  };

  const submitPO = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/purchase-orders', {
        purchase_request_id: poForm.purchase_request_id || null,
        vendor_id: poForm.vendor_id,
        tax_amount: poForm.tax_amount,
        items: [{ item_name: poForm.item_name || 'Ordered Items', ordered_qty: poForm.ordered_qty, unit_price: poForm.unit_price }],
      });
      toast?.success('Purchase order generated cleanly.');
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'PO generation failed');
    }
  };

  const submitGRN = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/goods-receipts', grnForm);
      toast?.success('Goods receipt note verified.');
      setGrnForm((p) => ({ ...p, delivery_reference: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'GRN posting blocked');
    }
  };

  const submitInvoice = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/invoices', { ...invForm, purchase_order_id: invForm.purchase_order_id || null });
      toast?.success('Vendor invoice recorded & linked to Expense ledger!');
      setInvForm((p) => ({ ...p, invoice_number: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Invoice posting blocked');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <CreditCard className="w-6 h-6 text-indigo-600" />
            Procurement, Purchase Approvals, POs, GRN, Vendors & Expense Invoices ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            End-to-end Requisition &rarr; Threshold Approval &rarr; Purchase Order &rarr; Goods Receipt &rarr; Expense-synced Vendor Invoice.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={submitPR} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">New Purchase Requisition</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Requested Item / Equipment" value={prForm.item_name} onChange={(e) => setPrForm({ ...prForm, item_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={prForm.department_id} onChange={(e) => setPrForm({ ...prForm, department_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Department</option>
                {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <input required type="number" min="1" value={prForm.quantity} onChange={(e) => setPrForm({ ...prForm, quantity: e.target.value })} placeholder="Qty" className="border rounded-lg px-3 py-2" />
              <input required type="number" min="0" value={prForm.estimated_unit_cost} onChange={(e) => setPrForm({ ...prForm, estimated_unit_cost: e.target.value })} placeholder="Est Unit Cost ₹" className="border rounded-lg px-3 py-2" />
              <input required placeholder="Justification / Purpose" value={prForm.reason} onChange={(e) => setPrForm({ ...prForm, reason: e.target.value })} className="border rounded-lg px-3 py-2 sm:col-span-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Submit Purchase Request</button>
          </form>

          <form onSubmit={submitVendor} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Register Equipment / Stock Vendor</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Vendor / Supplier Name" value={vendorForm.vendor_name} onChange={(e) => setVendorForm({ ...vendorForm, vendor_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Contact Person" value={vendorForm.contact_person} onChange={(e) => setVendorForm({ ...vendorForm, contact_person: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Phone" value={vendorForm.phone} onChange={(e) => setVendorForm({ ...vendorForm, phone: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="GSTIN / Tax ID" value={vendorForm.tax_gst_number} onChange={(e) => setVendorForm({ ...vendorForm, tax_gst_number: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium">Save Vendor</button>
          </form>

          <form onSubmit={submitPO} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Issue Purchase Order (PO)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select value={poForm.purchase_request_id} onChange={(e) => {
                const chosen = prs.find((x) => x.id === e.target.value);
                setPoForm((p) => ({ ...p, purchase_request_id: e.target.value, item_name: chosen?.item_name || p.item_name, ordered_qty: chosen?.quantity || p.ordered_qty, unit_price: chosen?.estimated_unit_cost || p.unit_price }));
              }} className="border rounded-lg px-3 py-2">
                <option value="">Direct PO / Approved PR</option>
                {prs.filter((p) => ['approved', 'chairman_approved', 'principal_approved'].includes(p.status)).map((p) => (
                  <option key={p.id} value={p.id}>{p.request_number} - {p.item_name}</option>
                ))}
              </select>
              <select required value={poForm.vendor_id} onChange={(e) => setPoForm({ ...poForm, vendor_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select Vendor</option>
                {refs.vendors?.map((v) => <option key={v.id} value={v.id}>{v.vendor_name}</option>)}
              </select>
              <input required placeholder="Line Item Description" value={poForm.item_name} onChange={(e) => setPoForm({ ...poForm, item_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input required type="number" min="1" placeholder="Ordered Qty" value={poForm.ordered_qty} onChange={(e) => setPoForm({ ...poForm, ordered_qty: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-sky-600 text-white rounded-lg text-sm font-medium">Create Purchase Order</button>
          </form>

          <form onSubmit={submitGRN} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900">Record Goods Receipt Note (GRN)</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <select required value={grnForm.purchase_order_id} onChange={(e) => setGrnForm({ ...grnForm, purchase_order_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Select PO</option>
                {pos.map((po) => <option key={po.id} value={po.id}>{po.po_number} - {po.vendor_name}</option>)}
              </select>
              <input required placeholder="Delivery Note / DC Ref" value={grnForm.delivery_reference} onChange={(e) => setGrnForm({ ...grnForm, delivery_reference: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input type="number" min="1" placeholder="Received Qty" value={grnForm.received_qty} onChange={(e) => setGrnForm({ ...grnForm, received_qty: e.target.value, accepted_qty: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input type="number" min="0" placeholder="Accepted Qty" value={grnForm.accepted_qty} onChange={(e) => setGrnForm({ ...grnForm, accepted_qty: e.target.value })} className="border rounded-lg px-3 py-2" />
            </div>
            <button type="submit" className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium">Verify & Record GRN</button>
          </form>
        </div>

        <form onSubmit={submitInvoice} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm grid grid-cols-1 md:grid-cols-5 gap-3 items-center text-sm">
          <select required value={invForm.vendor_id} onChange={(e) => setInvForm({ ...invForm, vendor_id: e.target.value })} className="border rounded-lg px-3 py-2">
            <option value="">Vendor</option>
            {refs.vendors?.map((v) => <option key={v.id} value={v.id}>{v.vendor_name}</option>)}
          </select>
          <input required placeholder="Vendor Invoice #" value={invForm.invoice_number} onChange={(e) => setInvForm({ ...invForm, invoice_number: e.target.value })} className="border rounded-lg px-3 py-2" />
          <input required type="number" min="0" placeholder="Subtotal ₹" value={invForm.subtotal} onChange={(e) => setInvForm({ ...invForm, subtotal: e.target.value })} className="border rounded-lg px-3 py-2" />
          <input type="number" min="0" placeholder="Tax ₹" value={invForm.tax_amount} onChange={(e) => setInvForm({ ...invForm, tax_amount: e.target.value })} className="border rounded-lg px-3 py-2" />
          <button type="submit" className="px-4 py-2 bg-amber-600 text-white rounded-lg font-medium flex items-center justify-center gap-1"><DollarSign className="w-4 h-4" /> Post Invoice</button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h2 className="font-semibold text-slate-900 mb-3 flex items-center gap-2"><FileCheck className="w-4 h-4 text-indigo-600" /> Purchase Requests, Orders & Vendor Invoices</h2>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr><th className="py-2 px-3">Req #</th><th className="py-2 px-3">Item (Qty x Est)</th><th className="py-2 px-3">Total ₹</th><th className="py-2 px-3">Status</th><th className="py-2 px-3">Decision</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {prs.map((p) => (
                <tr key={p.id}>
                  <td className="py-2 px-3 font-mono text-xs">{p.request_number}</td>
                  <td className="py-2 px-3">{p.item_name} ({p.quantity} &times; ₹{p.estimated_unit_cost})</td>
                  <td className="py-2 px-3 font-semibold">₹{p.estimated_total}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{p.status}</span></td>
                  <td className="py-2 px-3 flex flex-wrap gap-1">
                    {['submitted', 'dept_approved', 'principal_approved'].includes(p.status) && (
                      <>
                        <button onClick={() => decidePR(p.id, 'chairman_approved')} className="px-2 py-1 bg-emerald-600 text-white rounded text-xs">Approve</button>
                        <button onClick={() => decidePR(p.id, 'rejected')} className="px-2 py-1 bg-rose-600 text-white rounded text-xs">Reject</button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="text-xs text-slate-500 mt-3">
            POs Issued: {pos.length} · Invoices Logged to Expense Pipeline: {invoices.length}
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
