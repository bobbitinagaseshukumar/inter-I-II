import React, { useState, useEffect, useCallback } from 'react';
import { FolderOpen, PlusCircle, Building, Download } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

const sanitizeCsvCell = (val) => {
  const s = String(val ?? '');
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`;
};

export default function InvCategoriesLocationsAssetsPage({ mode = 'asset-register' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ categories: [], subcategories: [], locations: [], vendors: [], departments: [], hostel_rooms: [], libraries: [] });
  const [assets, setAssets] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [catForm, setCatForm] = useState({ code: '', name: '', asset_tracking_mode: 'individual_asset', depreciation_rate_pct: 15 });
  const [locForm, setLocForm] = useState({ location_code: '', location_name: '', location_type: 'laboratory', department_id: '', hostel_id: '', library_id: '' });
  const [assetForm, setAssetForm] = useState({
    asset_name: '', category_id: '', brand: '', model: '', serial_number: '',
    purchase_cost: 0, vendor_id: '', location_id: '', department_id: '',
    warranty_start_date: '', warranty_end_date: '', hostel_room_id: '',
  });

  const loadAll = useCallback(async () => {
    try {
      const [rfRes, asRes] = await Promise.all([
        apiClient.get('/inventory/v2/reference-options'),
        apiClient.get('/inventory/v2/assets', {
          params: {
            search: search || undefined,
            categoryId: catFilter || undefined,
            departmentId: deptFilter || undefined,
            status: statusFilter || undefined,
          },
        }),
      ]);
      const rf = rfRes.data?.data || { categories: [], locations: [] };
      setRefs(rf);
      setAssets(asRes.data?.data || []);
      setAssetForm((p) => ({
        ...p,
        category_id: p.category_id || rf.categories?.[0]?.id || '',
        location_id: p.location_id || rf.locations?.[0]?.id || '',
      }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not load asset register');
    }
  }, [search, catFilter, deptFilter, statusFilter, toast]);

  const exportAssetsCsv = () => {
    if (!assets.length) return toast?.error('No assets to export');
    const headers = ['Asset Code', 'QR Identifier', 'Name', 'Brand', 'Serial', 'Category', 'Department', 'Location', 'Purchase Cost', 'Book Value', 'Status'];
    const lines = [
      headers.join(','),
      ...assets.map((a) => [
        a.asset_code, a.qr_identifier, a.asset_name, a.brand || '', a.serial_number || '',
        a.category_name || '', a.department_name || '', a.location_name || '',
        a.purchase_cost ?? '', a.current_book_value ?? '', a.status,
      ].map(sanitizeCsvCell).join(',')),
    ];
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' }));
    a.download = `asset_register_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/categories', catForm);
      toast?.success('Asset category saved.');
      setCatForm({ code: '', name: '', asset_tracking_mode: 'individual_asset', depreciation_rate_pct: 15 });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to save category');
    }
  };

  const handleSaveLocation = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/locations', {
        ...locForm,
        department_id: locForm.department_id || null,
        hostel_id: locForm.hostel_id || null,
        library_id: locForm.library_id || null,
      });
      toast?.success('Campus storage / usage location created.');
      setLocForm({ location_code: '', location_name: '', location_type: 'laboratory', department_id: '', hostel_id: '', library_id: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save location');
    }
  };

  const handleSaveAsset = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/inventory/v2/assets', {
        ...assetForm,
        vendor_id: assetForm.vendor_id || null,
        location_id: assetForm.location_id || null,
        department_id: assetForm.department_id || null,
        hostel_room_id: assetForm.hostel_room_id || null,
        warranty_start_date: assetForm.warranty_start_date || null,
        warranty_end_date: assetForm.warranty_end_date || null,
      });
      toast?.success('Asset registered with unique code & QR/barcode tag!');
      setAssetForm((p) => ({ ...p, asset_name: '', serial_number: '', brand: '', model: '', purchase_cost: 0 }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Asset registration failed');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <FolderOpen className="w-6 h-6 text-indigo-600" />
            Asset Categories, Campus Locations & Master Asset Register ({mode})
          </h1>
          <p className="text-sm text-slate-600">
            Register college laptops, lab instruments, projectors, furniture & hostel/library assets with auto QR/barcode identifiers.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form onSubmit={handleSaveAsset} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="font-semibold text-slate-900 flex items-center gap-2"><PlusCircle className="w-4 h-4 text-indigo-600" /> Register New College Asset</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              <input required placeholder="Asset Name (e.g. Dell OptiPlex 7090)" value={assetForm.asset_name} onChange={(e) => setAssetForm({ ...assetForm, asset_name: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select required value={assetForm.category_id} onChange={(e) => setAssetForm({ ...assetForm, category_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Category</option>
                {refs.categories?.map((c) => <option key={c.id} value={c.id}>{c.code} - {c.name}</option>)}
              </select>
              <input placeholder="Brand" value={assetForm.brand} onChange={(e) => setAssetForm({ ...assetForm, brand: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Model" value={assetForm.model} onChange={(e) => setAssetForm({ ...assetForm, model: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input placeholder="Unique Serial Number" value={assetForm.serial_number} onChange={(e) => setAssetForm({ ...assetForm, serial_number: e.target.value })} className="border rounded-lg px-3 py-2" />
              <input type="number" min="0" placeholder="Purchase Cost ₹" value={assetForm.purchase_cost} onChange={(e) => setAssetForm({ ...assetForm, purchase_cost: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={assetForm.location_id} onChange={(e) => setAssetForm({ ...assetForm, location_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Storage / Room Location</option>
                {refs.locations?.map((l) => <option key={l.id} value={l.id}>{l.location_code} - {l.location_name}</option>)}
              </select>
              <select value={assetForm.department_id} onChange={(e) => setAssetForm({ ...assetForm, department_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Department (Optional)</option>
                {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </select>
              <input type="date" placeholder="Warranty End Date" value={assetForm.warranty_end_date} onChange={(e) => setAssetForm({ ...assetForm, warranty_end_date: e.target.value })} className="border rounded-lg px-3 py-2" />
              <select value={assetForm.hostel_room_id} onChange={(e) => setAssetForm({ ...assetForm, hostel_room_id: e.target.value })} className="border rounded-lg px-3 py-2">
                <option value="">Hostel Room Link (If Hostel Asset)</option>
                {refs.hostel_rooms?.map((hr) => <option key={hr.id} value={hr.id}>{hr.hostel_name} - Rm {hr.room_number}</option>)}
              </select>
            </div>
            <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium">Register Asset & Generate QR</button>
          </form>

          <div className="space-y-6">
            <form onSubmit={handleSaveLocation} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="font-semibold text-slate-900 flex items-center gap-2"><Building className="w-4 h-4 text-emerald-600" /> Add Campus Location / Store Room</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <input required placeholder="Code (e.g. LAB-CS-1)" value={locForm.location_code} onChange={(e) => setLocForm({ ...locForm, location_code: e.target.value })} className="border rounded-lg px-3 py-2" />
                <input required placeholder="Location Name" value={locForm.location_name} onChange={(e) => setLocForm({ ...locForm, location_name: e.target.value })} className="border rounded-lg px-3 py-2" />
                <select value={locForm.location_type} onChange={(e) => setLocForm({ ...locForm, location_type: e.target.value })} className="border rounded-lg px-3 py-2">
                  <option value="laboratory">Laboratory</option>
                  <option value="classroom">Classroom</option>
                  <option value="office">Office</option>
                  <option value="library">Library</option>
                  <option value="hostel">Hostel</option>
                  <option value="store_room">Central Store Room</option>
                </select>
                <select value={locForm.department_id} onChange={(e) => setLocForm({ ...locForm, department_id: e.target.value })} className="border rounded-lg px-3 py-2">
                  <option value="">Department (Optional)</option>
                  {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
              <button type="submit" className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium">Save Location</button>
            </form>

            <form onSubmit={handleSaveCategory} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="font-semibold text-slate-900">Create / Update Asset Category</h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                <input required placeholder="Code (e.g. DRONE)" value={catForm.code} onChange={(e) => setCatForm({ ...catForm, code: e.target.value })} className="border rounded-lg px-3 py-2" />
                <input required placeholder="Category Name" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="border rounded-lg px-3 py-2" />
                <input type="number" min="0" max="100" value={catForm.depreciation_rate_pct} onChange={(e) => setCatForm({ ...catForm, depreciation_rate_pct: e.target.value })} placeholder="Depr %" className="border rounded-lg px-3 py-2" />
              </div>
              <button type="submit" className="px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium">Save Category</button>
            </form>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto space-y-3">
          <div className="flex flex-wrap justify-between items-center gap-3">
            <h2 className="font-semibold text-slate-900">Institutional Asset Register ({assets.length} Items)</h2>
            <button type="button" onClick={exportAssetsCsv} className="inline-flex items-center gap-1.5 px-3 py-1.5 border rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-50">
              <Download className="w-3.5 h-3.5" /> Export CSV
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
            <input placeholder="Search code, name, serial, QR..." value={search} onChange={(e) => setSearch(e.target.value)} className="border rounded-lg px-3 py-2" />
            <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="border rounded-lg px-2 py-2 bg-white">
              <option value="">All Categories</option>
              {refs.categories?.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="border rounded-lg px-2 py-2 bg-white">
              <option value="">All Departments</option>
              {refs.departments?.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border rounded-lg px-2 py-2 bg-white">
              <option value="">All Statuses</option>
              {['available', 'assigned', 'in_use', 'under_maintenance', 'damaged', 'lost', 'disposed'].map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs uppercase text-slate-600">
              <tr>
                <th className="py-2 px-3">Asset Code / QR</th>
                <th className="py-2 px-3">Name &amp; Model</th>
                <th className="py-2 px-3">Serial</th>
                <th className="py-2 px-3">Category / Location</th>
                <th className="py-2 px-3">Cost / Book Value</th>
                <th className="py-2 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {assets.map((a) => (
                <tr key={a.id}>
                  <td className="py-2 px-3 font-mono text-xs">{a.asset_code} / {a.qr_identifier}</td>
                  <td className="py-2 px-3 font-medium">{a.asset_name} {a.brand ? `(${a.brand})` : ''}</td>
                  <td className="py-2 px-3 text-xs">{a.serial_number || '—'}</td>
                  <td className="py-2 px-3 text-xs">{a.category_name} · {a.location_name || a.department_name || 'Central Store'}</td>
                  <td className="py-2 px-3">₹{a.purchase_cost ?? '—'} {a.current_book_value != null ? <span className="text-xs text-slate-500">/ ₹{a.current_book_value}</span> : ''}</td>
                  <td className="py-2 px-3"><span className="px-2 py-0.5 rounded bg-slate-100 text-xs">{a.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </PageTransition>
  );
}
