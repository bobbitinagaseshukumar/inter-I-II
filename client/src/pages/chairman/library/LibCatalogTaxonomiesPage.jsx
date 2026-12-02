import React, { useState, useEffect, useCallback } from 'react';
import { BookOpen, PlusCircle, Tag, Users } from 'lucide-react';
import apiClient from '../../../api/client';
import { PageTransition } from '../../../components/common/PageTransition';
import { useToast } from '../../../hooks';

export default function LibCatalogTaxonomiesPage({ mode = 'catalogue' }) {
  const toast = useToast();
  const [refs, setRefs] = useState({ categories: [], authors: [], publishers: [], branches: [], locations: [] });
  const [books, setBooks] = useState([]);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [bookForm, setBookForm] = useState({
    title: '', primary_author: '', isbn_13: '', publisher_name: '', edition: '2026 Edition',
    publication_year: 2026, category_id: '', branch_id: '', subject: '', call_number: '',
    shelf_location: 'RACK-A1', rack_number: '101', is_reference_only: false, initial_copies_count: 2,
    purchase_price: 450,
  });
  const [catForm, setCatForm] = useState({ code: '', name: '', category_type: 'academic', description: '' });
  const [authorForm, setAuthorForm] = useState({ name: '', affiliation: '' });
  const [pubForm, setPubForm] = useState({ name: '', address: '', contact_email: '' });

  const loadAll = useCallback(async () => {
    try {
      const [rRes, bRes] = await Promise.all([
        apiClient.get('/library/v2/reference-options'),
        apiClient.get('/library/v2/books', { params: { search: search || undefined, categoryId: catFilter || undefined } }),
      ]);
      const rf = rRes.data?.data || {};
      setRefs(rf);
      setBooks(bRes.data?.data || []);
      setBookForm((p) => ({ ...p, category_id: p.category_id || rf.categories?.[0]?.id || '' }));
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Failed to load library catalog');
    }
  }, [search, catFilter, toast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveBook = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/books', {
        ...bookForm,
        branch_id: bookForm.branch_id ? Number(bookForm.branch_id) : null,
        category_id: bookForm.category_id || null,
        initial_copies_count: Number(bookForm.initial_copies_count || 0),
        purchase_price: Number(bookForm.purchase_price || 0),
      });
      toast?.success('Book catalog title and physical copies saved cleanly.');
      setBookForm((p) => ({ ...p, title: '', isbn_13: '', subject: '', call_number: '' }));
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save book catalog title');
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/categories', catForm);
      toast?.success('Book category saved.');
      setCatForm({ code: '', name: '', category_type: 'academic', description: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not save category');
    }
  };

  const handleSaveAuthor = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/authors', authorForm);
      toast?.success('Author saved cleanly.');
      setAuthorForm({ name: '', affiliation: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not add author');
    }
  };

  const handleSavePublisher = async (e) => {
    e.preventDefault();
    try {
      await apiClient.post('/library/v2/publishers', pubForm);
      toast?.success('Publisher saved cleanly.');
      setPubForm({ name: '', address: '', contact_email: '' });
      loadAll();
    } catch (err) {
      toast?.error(err.response?.data?.message || 'Could not add publisher');
    }
  };

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              {mode === 'add-book' ? 'Register New Book Title & Accessions'
                : mode === 'categories' ? 'Book Categories & Subjects'
                  : mode === 'authors' ? 'Authors & Publishers Directory'
                    : 'College Library Book Catalogue'}
            </h1>
            <p className="text-sm text-slate-600">
              Manage master book titles separately from physical accessioned copies, ISBNs, branches & racks.
            </p>
          </div>
        </div>

        {(mode === 'add-book' || mode === 'catalogue') && (
          <form onSubmit={handleSaveBook} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <PlusCircle className="w-4 h-4 text-indigo-600" /> Add Book Title to Library Catalogue
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input required placeholder="Book Title *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={bookForm.title}
                onChange={(e) => setBookForm((p) => ({ ...p, title: e.target.value }))} />
              <input required placeholder="Primary Author *" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={bookForm.primary_author}
                onChange={(e) => setBookForm((p) => ({ ...p, primary_author: e.target.value }))} />
              <input placeholder="ISBN-13" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={bookForm.isbn_13}
                onChange={(e) => setBookForm((p) => ({ ...p, isbn_13: e.target.value }))} />
              <input placeholder="Publisher Name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={bookForm.publisher_name}
                onChange={(e) => setBookForm((p) => ({ ...p, publisher_name: e.target.value }))} />
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={bookForm.category_id}
                onChange={(e) => setBookForm((p) => ({ ...p, category_id: e.target.value }))}>
                <option value="">Select Category</option>
                {(refs.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={bookForm.branch_id}
                onChange={(e) => setBookForm((p) => ({ ...p, branch_id: e.target.value }))}>
                <option value="">All Branches / General</option>
                {(refs.branches || []).map((b) => <option key={b.id} value={b.id}>{b.name} ({b.code})</option>)}
              </select>
              <input placeholder="Call / Shelf Number" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={bookForm.shelf_location}
                onChange={(e) => setBookForm((p) => ({ ...p, shelf_location: e.target.value }))} />
              <input type="number" min={0} max={50} placeholder="Initial Copies Count" className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                value={bookForm.initial_copies_count} onChange={(e) => setBookForm((p) => ({ ...p, initial_copies_count: e.target.value }))} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={bookForm.is_reference_only}
                  onChange={(e) => setBookForm((p) => ({ ...p, is_reference_only: e.target.checked }))} />
                Reference Only (Restrict Student Home Borrowing)
              </label>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700">
                Save Title & Auto-Generate Barcodes
              </button>
            </div>
          </form>
        )}

        {mode === 'categories' && (
          <form onSubmit={handleSaveCategory} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <Tag className="w-4 h-4 text-indigo-600" /> Add Book Category
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <input required placeholder="Code (e.g. CAT-BOT)" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={catForm.code}
                onChange={(e) => setCatForm((p) => ({ ...p, code: e.target.value }))} />
              <input required placeholder="Category Name" className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={catForm.name}
                onChange={(e) => setCatForm((p) => ({ ...p, name: e.target.value }))} />
              <select className="rounded-lg border border-slate-300 px-3 py-2 text-sm" value={catForm.category_type}
                onChange={(e) => setCatForm((p) => ({ ...p, category_type: e.target.value }))}>
                <option value="academic">Academic</option>
                <option value="reference">Reference</option>
                <option value="competitive">Competitive Exam</option>
                <option value="digital">Digital</option>
                <option value="periodical">Periodical</option>
              </select>
              <button type="submit" className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold">Save Category</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3">
              {(refs.categories || []).map((c) => (
                <div key={c.id} className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-sm">
                  <div className="font-semibold text-slate-900">{c.name}</div>
                  <div className="text-xs text-slate-500">{c.code} · {c.academic_level}</div>
                </div>
              ))}
            </div>
          </form>
        )}

        {mode === 'authors' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <form onSubmit={handleSaveAuthor} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2"><Users className="w-4 h-4 text-indigo-600" /> Authors</h2>
              <div className="flex gap-2">
                <input required placeholder="Author Name" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" value={authorForm.name}
                  onChange={(e) => setAuthorForm((p) => ({ ...p, name: e.target.value }))} />
                <input placeholder="Affiliation" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" value={authorForm.affiliation}
                  onChange={(e) => setAuthorForm((p) => ({ ...p, affiliation: e.target.value }))} />
                <button type="submit" className="px-3 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium">Add</button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {(refs.authors || []).map((a) => (
                  <div key={a.id} className="py-2 text-sm flex justify-between"><span className="font-medium">{a.name}</span><span className="text-xs text-slate-500">{a.affiliation || '—'}</span></div>
                ))}
              </div>
            </form>

            <form onSubmit={handleSavePublisher} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2"><BookOpen className="w-4 h-4 text-emerald-600" /> Publishers</h2>
              <div className="flex gap-2">
                <input required placeholder="Publisher Name" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" value={pubForm.name}
                  onChange={(e) => setPubForm((p) => ({ ...p, name: e.target.value }))} />
                <input placeholder="City / Address" className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm" value={pubForm.address}
                  onChange={(e) => setPubForm((p) => ({ ...p, address: e.target.value }))} />
                <button type="submit" className="px-3 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium">Add</button>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                {(refs.publishers || []).map((p) => (
                  <div key={p.id} className="py-2 text-sm flex justify-between"><span className="font-medium">{p.name}</span><span className="text-xs text-slate-500">{p.address || '—'}</span></div>
                ))}
              </div>
            </form>
          </div>
        )}

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-slate-900">Catalogue Titles ({books.length})</h2>
            <div className="flex flex-wrap gap-2">
              <input placeholder="Search title / author / ISBN..." className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                value={search} onChange={(e) => setSearch(e.target.value)} />
              <select className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
                <option value="">All Categories</option>
                {(refs.categories || []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 text-xs uppercase">
                <tr>
                  <th className="py-2 px-3">Title & ISBN</th>
                  <th className="py-2 px-3">Author / Publisher</th>
                  <th className="py-2 px-3">Category / Branch</th>
                  <th className="py-2 px-3">Shelf</th>
                  <th className="py-2 px-3">Total</th>
                  <th className="py-2 px-3">Available</th>
                  <th className="py-2 px-3">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {books.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2 px-3 font-medium text-slate-900">
                      {b.title}
                      {b.is_reference_only && <span className="ml-2 px-1.5 py-0.5 text-[10px] rounded bg-amber-100 text-amber-800">REF ONLY</span>}
                      <div className="text-xs text-slate-500">{b.isbn_13 || 'No ISBN-13'}</div>
                    </td>
                    <td className="py-2 px-3 text-slate-700">{b.primary_author} <div className="text-xs text-slate-500">{b.publisher_label || b.publisher_name || '—'}</div></td>
                    <td className="py-2 px-3 text-slate-600">{b.category_label || b.category_name || 'General'} {b.branch_name ? `(${b.branch_name})` : ''}</td>
                    <td className="py-2 px-3 text-slate-600">{b.shelf_location || '—'}</td>
                    <td className="py-2 px-3 font-semibold">{b.total_copies_live ?? b.total_copies ?? 0}</td>
                    <td className="py-2 px-3 text-emerald-700 font-semibold">{b.available_copies_live ?? b.available_copies ?? 0}</td>
                    <td className="py-2 px-3 text-indigo-700 font-semibold">{b.issued_copies_live ?? b.issued_copies ?? 0}</td>
                  </tr>
                ))}
                {!books.length && <tr><td colSpan={7} className="py-6 text-center text-slate-500">No books matching filter yet.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </PageTransition>
  );
}
