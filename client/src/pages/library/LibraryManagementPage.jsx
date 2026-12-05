/**
 * Complete College Library Management System
 * Module 12: Admin & Librarian Dashboard, Book Catalogue, Copy Inventory,
 *            Issue/Return Circulation Desk, Renewals, Reservations, Overdue & Fines,
 *            Acquisitions, Periodicals, Digital Library, Inventory Audits & Self-Service
 */

import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  BookOpen,
  BookMarked,
  Bookmark,
  Search,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Clock,
  DollarSign,
  Users,
  QrCode,
  Barcode,
  Layers,
  Download,
  Upload,
  Printer,
  Building,
  Shield,
  ArrowRight,
  ExternalLink,
  FileText,
  Check,
  X,
  SlidersHorizontal,
  ChevronRight,
  Sparkles,
  HelpCircle,
  Eye,
  Info,
  Calendar,
  AlertCircle,
  TrendingUp,
  Tag,
  CheckSquare,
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

export default function LibraryManagementPage({ defaultPerspective = 'librarian', defaultTab = 'dashboard' }) {
  const [searchParams] = useSearchParams();
  const initialSearch = searchParams.get('search') || '';
  // Perspective Switcher: 'librarian' (Operations), 'student' (Self-Service), 'faculty' (Self-Service)
  const [rolePerspective, setRolePerspective] = useState(defaultPerspective);
  const [activeTab, setActiveTab] = useState(initialSearch ? 'catalogue' : defaultTab);
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [notification, setNotification] = useState(null);

  useEffect(() => {
    setRolePerspective(defaultPerspective);
  }, [defaultPerspective]);

  useEffect(() => {
    const q = searchParams.get('search');
    if (q) {
      setSearchQuery(q);
      setActiveTab('catalogue');
    }
  }, [searchParams]);

  // Modals
  const [isIssueModalOpen, setIsIssueModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [isAddBookModalOpen, setIsAddBookModalOpen] = useState(false);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
  const [selectedBarcodeCopy, setSelectedBarcodeCopy] = useState(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isReceiptModalOpen, setIsReceiptModalOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const [isAcquisitionModalOpen, setIsAcquisitionModalOpen] = useState(false);
  const [isAuditModalOpen, setIsAuditModalOpen] = useState(false);

  // --- Initial State Seed Data ---
  const [locations, setLocations] = useState([
    { id: 'lib-001', code: 'LIB-MAIN', name: 'Central Institutional Library', building: 'Radhakrishnan Block', floor: '1st & 2nd Floor', active: true },
    { id: 'lib-002', code: 'LIB-SCI', name: 'Science & Lab Reference Collection', building: 'Science Complex', floor: 'Ground Floor', active: true },
    { id: 'lib-003', code: 'LIB-READ', name: 'Student Silent Reading Room', building: 'Academic Block', floor: '3rd Floor', active: true },
    { id: 'lib-004', code: 'LIB-DIGI', name: 'Digital E-Learning Resource Center', building: 'Computer Science Center', floor: '1st Floor', active: true },
  ]);

  const [categories, setCategories] = useState([
    { id: 'cat-001', name: 'Mathematics', code: 'CAT-MATH' },
    { id: 'cat-002', name: 'Physics', code: 'CAT-PHYS' },
    { id: 'cat-003', name: 'Chemistry', code: 'CAT-CHEM' },
    { id: 'cat-004', name: 'Biology & Life Sciences', code: 'CAT-BIO' },
    { id: 'cat-005', name: 'Computer Science & IT', code: 'CAT-CS' },
    { id: 'cat-006', name: 'English & Literature', code: 'CAT-ENG' },
    { id: 'cat-007', name: 'Commerce & Accountancy', code: 'CAT-COMM' },
    { id: 'cat-008', name: 'Competitive Exam Preparation', code: 'CAT-COMPETITIVE' },
  ]);

  const [books, setBooks] = useState([
    {
      id: 'book-001',
      title: 'Concepts of Physics (Part 1 & 2)',
      subtitle: 'Comprehensive Mechanics, Waves & Optics',
      isbn_13: '9788177091878',
      primary_author: 'Dr. H. C. Verma',
      publisher_name: 'Bharati Bhawan Publishers',
      category_name: 'Physics',
      edition: '2024 Edition',
      copies_count: 5,
      available_copies: 4,
      issued_copies: 1,
      reserved_copies: 0,
      shelf_location: 'Shelf B-03',
      rack_number: 'Rack 12',
      is_reference_only: false,
      cover_image_url: 'https://images.unsplash.com/photo-1532012164546-f432f2e3777f?w=400',
    },
    {
      id: 'book-002',
      title: 'Plane Trigonometry & Coordinate Geometry',
      subtitle: 'Classical Mathematics for Intermediate & JEE',
      isbn_13: '9789351762140',
      primary_author: 'Dr. S. L. Loney',
      publisher_name: 'Cambridge University Press',
      category_name: 'Mathematics',
      edition: 'Classic Reprint',
      copies_count: 4,
      available_copies: 3,
      issued_copies: 1,
      reserved_copies: 0,
      shelf_location: 'Shelf A-01',
      rack_number: 'Rack 04',
      is_reference_only: false,
      cover_image_url: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400',
    },
    {
      id: 'book-003',
      title: 'A Textbook of Physical Chemistry',
      subtitle: 'Theory & Advanced Numerical Problems',
      isbn_13: '9789382314561',
      primary_author: 'O. P. Tandon',
      publisher_name: 'G.R. Bathla & Sons',
      category_name: 'Chemistry',
      edition: '18th Edition',
      copies_count: 4,
      available_copies: 3,
      issued_copies: 0,
      reserved_copies: 1,
      shelf_location: 'Shelf C-02',
      rack_number: 'Rack 08',
      is_reference_only: false,
      cover_image_url: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400',
    },
    {
      id: 'book-004',
      title: 'Trueman Elementary Biology (Vol 1 & 2)',
      subtitle: 'Board Curriculum & Medical Entrance Pre-requisites',
      isbn_13: '9788187223542',
      primary_author: 'K. N. Bhatia & C. S. Mishra',
      publisher_name: 'Trueman Book Company',
      category_name: 'Biology & Life Sciences',
      edition: '2024 Edition',
      copies_count: 6,
      available_copies: 5,
      issued_copies: 1,
      reserved_copies: 0,
      shelf_location: 'Shelf D-01',
      rack_number: 'Rack 15',
      is_reference_only: false,
      cover_image_url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=400',
    },
    {
      id: 'book-005',
      title: 'Computer Science with Python for Grade 11 & 12',
      subtitle: 'Data Structures & MySQL Database Interfacing',
      isbn_13: '9789389823455',
      primary_author: 'Sumita Arora',
      publisher_name: 'Dhanpat Rai & Co.',
      category_name: 'Computer Science & IT',
      edition: '2025 Revised Edition',
      copies_count: 4,
      available_copies: 4,
      issued_copies: 0,
      reserved_copies: 0,
      shelf_location: 'Shelf E-04',
      rack_number: 'Rack 20',
      is_reference_only: false,
      cover_image_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=400',
    },
    {
      id: 'book-006',
      title: 'Oxford English Reference Dictionary & Advanced Grammar',
      subtitle: 'Comprehensive Lexicon (Institutional Archive)',
      isbn_13: '9780198600497',
      primary_author: 'Oxford University Editorial Board',
      publisher_name: 'Cambridge University Press',
      category_name: 'Institutional Reference Volumes',
      edition: '2nd Major Edition',
      copies_count: 2,
      available_copies: 2,
      issued_copies: 0,
      reserved_copies: 0,
      shelf_location: 'Reference Carrel 01',
      rack_number: 'Rack REF-01',
      is_reference_only: true,
      cover_image_url: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=400',
    },
  ]);

  const [copies, setCopies] = useState([
    { id: 'copy-001', book_id: 'book-001', accession_number: 'ACC-2026-0001', barcode: 'BC-9788177091878-001', title: 'Concepts of Physics (Part 1 & 2)', location: 'LIB-MAIN', shelf: 'Shelf B-03', condition: 'Good Condition', status: 'issued' },
    { id: 'copy-002', book_id: 'book-001', accession_number: 'ACC-2026-0002', barcode: 'BC-9788177091878-002', title: 'Concepts of Physics (Part 1 & 2)', location: 'LIB-MAIN', shelf: 'Shelf B-03', condition: 'Good Condition', status: 'available' },
    { id: 'copy-003', book_id: 'book-001', accession_number: 'ACC-2026-0003', barcode: 'BC-9788177091878-003', title: 'Concepts of Physics (Part 1 & 2)', location: 'LIB-MAIN', shelf: 'Shelf B-03', condition: 'Good Condition', status: 'available' },
    { id: 'copy-006', book_id: 'book-002', accession_number: 'ACC-2026-0006', barcode: 'BC-9789351762140-001', title: 'Plane Trigonometry & Coordinate Geometry', location: 'LIB-MAIN', shelf: 'Shelf A-01', condition: 'Good Condition', status: 'issued' },
    { id: 'copy-007', book_id: 'book-002', accession_number: 'ACC-2026-0007', barcode: 'BC-9789351762140-002', title: 'Plane Trigonometry & Coordinate Geometry', location: 'LIB-MAIN', shelf: 'Shelf A-01', condition: 'Good Condition', status: 'available' },
    { id: 'copy-009', book_id: 'book-003', accession_number: 'ACC-2026-0009', barcode: 'BC-9789382314561-001', title: 'A Textbook of Physical Chemistry', location: 'LIB-MAIN', shelf: 'Shelf C-02', condition: 'Good Condition', status: 'reserved' },
    { id: 'copy-011', book_id: 'book-004', accession_number: 'ACC-2026-0011', barcode: 'BC-9788187223542-001', title: 'Trueman Elementary Biology (Vol 1 & 2)', location: 'LIB-MAIN', shelf: 'Shelf D-01', condition: 'Good Condition', status: 'issued' },
    { id: 'copy-013', book_id: 'book-006', accession_number: 'ACC-2026-REF-01', barcode: 'BC-9780198600497-001', title: 'Oxford English Reference Dictionary', location: 'LIB-MAIN', shelf: 'Carrel 01', condition: 'Good Condition', status: 'reference_only' },
  ]);

  const [members, setMembers] = useState([
    { id: 'mem-001', member_number: 'LIB-MEM-2026-STU-001', name: 'Rahul Sharma', category: 'student', branch: 'MPC 1st Year', activeLoans: 1, maxLoans: 3, status: 'active', email: 'rahul.sharma@student.intercollege.edu' },
    { id: 'mem-002', member_number: 'LIB-MEM-2026-FAC-001', name: 'Dr. G. V. Rao', category: 'faculty', branch: 'Dept of Mathematics', activeLoans: 1, maxLoans: 10, status: 'active', email: 'gv.rao@intercollege.edu' },
    { id: 'mem-003', member_number: 'LIB-MEM-2026-STU-002', name: 'Priyanka Reddy', category: 'student', branch: 'BiPC 1st Year', activeLoans: 1, maxLoans: 3, status: 'active', email: 'priyanka.reddy@student.intercollege.edu' },
    { id: 'mem-004', member_number: 'LIB-MEM-2026-STU-003', name: 'Vikram Joshi', category: 'student', branch: 'MA 2nd Year', activeLoans: 0, maxLoans: 3, status: 'suspended', email: 'vikram.joshi@student.intercollege.edu' },
  ]);

  const [loans, setLoans] = useState([
    {
      id: 'loan-001',
      loan_number: 'LN-2026-0001',
      book_title: 'Concepts of Physics (Part 1 & 2)',
      accession_number: 'ACC-2026-0001',
      member_name: 'Rahul Sharma',
      member_number: 'LIB-MEM-2026-STU-001',
      member_category: 'student',
      issued_at: '2026-11-20',
      due_date: '2026-12-04',
      status: 'active',
      renewal_count: 0,
    },
    {
      id: 'loan-002',
      loan_number: 'LN-2026-0002',
      book_title: 'Plane Trigonometry & Coordinate Geometry',
      accession_number: 'ACC-2026-0006',
      member_name: 'Dr. G. V. Rao',
      member_number: 'LIB-MEM-2026-FAC-001',
      member_category: 'faculty',
      issued_at: '2026-11-15',
      due_date: '2026-12-15',
      status: 'active',
      renewal_count: 0,
    },
    {
      id: 'loan-003',
      loan_number: 'LN-2026-0003',
      book_title: 'Trueman Elementary Biology (Vol 1 & 2)',
      accession_number: 'ACC-2026-0011',
      member_name: 'Priyanka Reddy',
      member_number: 'LIB-MEM-2026-STU-002',
      member_category: 'student',
      issued_at: '2026-11-01',
      due_date: '2026-11-15',
      status: 'overdue',
      renewal_count: 0,
    },
  ]);

  const [reservations, setReservations] = useState([
    {
      id: 'res-001',
      reservation_number: 'RES-2026-0001',
      book_title: 'A Textbook of Physical Chemistry',
      author: 'O. P. Tandon',
      member_name: 'Rahul Sharma',
      queue_position: 1,
      status: 'available_for_collection',
      deadline: '2026-12-01',
    },
  ]);

  const [fines, setFines] = useState([
    {
      id: 'fine-001',
      fine_reference: 'FINE-2026-0001',
      member_name: 'Priyanka Reddy',
      book_title: 'Trueman Elementary Biology',
      overdue_days: 14,
      amount: 24.0,
      balance: 24.0,
      status: 'unpaid',
    },
    {
      id: 'fine-002',
      fine_reference: 'FINE-2026-0002',
      member_name: 'Vikram Joshi',
      book_title: 'Principles of Economics',
      overdue_days: 0,
      amount: 350.0,
      balance: 350.0,
      status: 'unpaid',
      reason: 'Lost Book Replacement Fee',
    },
  ]);

  const [acquisitions, setAcquisitions] = useState([
    {
      id: 'acq-001',
      request_number: 'ACQ-2026-0001',
      title: 'Advanced Inorganic Chemistry for Competitive Examinations',
      author: 'J. D. Lee / Sudarsan Guha',
      department: 'Department of Chemistry',
      quantity: 5,
      estimated_price: 699.0,
      status: 'approved',
      priority: 'high',
      requested_by: 'Prof. R. Narayana',
    },
    {
      id: 'acq-002',
      request_number: 'ACQ-2026-0002',
      title: 'Handbook of Plant Physiology & Cellular Morphology',
      author: 'Dr. Taiz & Dr. Zeiger',
      department: 'Department of Biology',
      quantity: 3,
      estimated_price: 1200.0,
      status: 'submitted',
      priority: 'medium',
      requested_by: 'Dr. S. K. Lakshmi',
    },
  ]);

  const [periodicals, setPeriodicals] = useState([
    { id: 'per-001', title: 'Current Science (Indian Academy of Sciences)', category: 'Academic Journal', frequency: 'Bi-Weekly', issn: '0011-3891', issuesCount: 12 },
    { id: 'per-002', title: 'Science Reporter (NIScPR - CSIR)', category: 'Magazine', frequency: 'Monthly', issn: '0036-8512', issuesCount: 6 },
    { id: 'per-003', title: 'Competition Success Review (CSR)', category: 'Magazine', frequency: 'Monthly', issn: '0970-0013', issuesCount: 6 },
  ]);

  const [digitalResources, setDigitalResources] = useState([
    { id: 'dig-001', title: 'BIE Model Question Papers & Detailed Solutions', category: 'PDF Reference', subject: 'Intermediate Board', size: '8.4 MB', access: 'College Only', downloads: 1420 },
    { id: 'dig-002', title: 'Interactive 3D Virtual Anatomy & Physiology Atlas', category: 'Educational Video', subject: 'Biology / Zoology', size: 'Online Tool', access: 'Licensed External', downloads: 480 },
    { id: 'dig-003', title: 'Python for Collegiate Data Structures Lab Codebook', category: 'Lecture Notes', subject: 'Computer Science', size: '4.2 MB', access: 'Public', downloads: 980 },
    { id: 'dig-004', title: 'IIT-JEE Advanced Physics Concept Archives & Derivations', category: 'E-Book', subject: 'Physics', size: '14.5 MB', access: 'College Only', downloads: 670 },
  ]);

  // Form States
  const [issueForm, setIssueForm] = useState({ memberId: 'mem-001', copyIdentifier: 'ACC-2026-0002', notes: 'Semester regular borrow' });
  const [returnForm, setReturnForm] = useState({ copyIdentifier: 'ACC-2026-0001', condition: 'Good Condition', notes: '' });
  const [newBookForm, setNewBookForm] = useState({
    title: '',
    primary_author: '',
    publisher_name: '',
    isbn_13: '',
    category_name: 'Physics',
    shelf_location: 'Shelf B-01',
    rack_number: 'Rack 10',
    copies_count: 3,
    purchase_price: 450,
  });
  const [newAcqForm, setNewAcqForm] = useState({
    title: '',
    author: '',
    department: 'Department of Physics',
    quantity: 3,
    estimated_price: 650,
    reason_for_purchase: 'Recommended for 2nd Year practical sessions',
  });

  // KPI Calculations
  const stats = useMemo(() => {
    const totalTitles = books.length;
    const totalPhysical = copies.length;
    const available = copies.filter((c) => c.status === 'available').length;
    const issued = copies.filter((c) => c.status === 'issued').length;
    const reserved = copies.filter((c) => c.status === 'reserved').length;
    const overdue = loans.filter((l) => l.status === 'overdue').length;
    const activeMems = members.filter((m) => m.status === 'active').length;
    const totalFines = fines.reduce((sum, f) => sum + (f.balance || 0), 0);
    return { totalTitles, totalPhysical, available, issued, reserved, overdue, activeMems, totalFines };
  }, [books, copies, loans, members, fines]);

  // Toast Helper
  const showToast = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 4000);
  };

  // --- Actions ---
  const handleIssueBook = (e) => {
    e.preventDefault();
    const copy = copies.find(
      (c) => c.accession_number.toLowerCase() === issueForm.copyIdentifier.trim().toLowerCase() ||
             c.barcode.toLowerCase() === issueForm.copyIdentifier.trim().toLowerCase()
    );
    if (!copy) {
      showToast(`Copy '${issueForm.copyIdentifier}' not found in inventory.`, 'error');
      return;
    }
    if (copy.status !== 'available') {
      showToast(`Copy '${copy.accession_number}' is not available (Status: ${copy.status.toUpperCase()}).`, 'error');
      return;
    }
    const member = members.find((m) => m.id === issueForm.memberId);
    if (!member) {
      showToast('Member not found.', 'error');
      return;
    }
    if (member.status !== 'active') {
      showToast(`Cannot issue: Member status is ${member.status.toUpperCase()}.`, 'error');
      return;
    }

    // Process issue
    copy.status = 'issued';
    const loanDuration = member.category === 'faculty' ? 30 : 14;
    const dueDate = new Date(Date.now() + loanDuration * 86400000).toISOString().split('T')[0];

    const newLoan = {
      id: `loan-${Date.now()}`,
      loan_number: `LN-2026-${String(loans.length + 1).padStart(4, '0')}`,
      book_title: copy.title,
      accession_number: copy.accession_number,
      member_name: member.name,
      member_number: member.member_number,
      member_category: member.category,
      issued_at: new Date().toISOString().split('T')[0],
      due_date: dueDate,
      status: 'active',
      renewal_count: 0,
    };

    setLoans([newLoan, ...loans]);
    member.activeLoans += 1;

    // Show printable receipt
    setActiveReceipt({
      type: 'ISSUE',
      transactionId: newLoan.loan_number,
      bookTitle: newLoan.book_title,
      accessionNumber: copy.accession_number,
      memberName: member.name,
      memberNumber: member.member_number,
      issueDate: newLoan.issued_at,
      dueDate: newLoan.due_date,
      libraryName: 'Central Institutional Library',
    });
    setIsIssueModalOpen(false);
    setIsReceiptModalOpen(true);
    showToast(`Book '${copy.title}' successfully issued to ${member.name}!`);
  };

  const handleReturnBook = (e) => {
    e.preventDefault();
    const copy = copies.find(
      (c) => c.accession_number.toLowerCase() === returnForm.copyIdentifier.trim().toLowerCase() ||
             c.barcode.toLowerCase() === returnForm.copyIdentifier.trim().toLowerCase()
    );
    if (!copy) {
      showToast(`Copy '${returnForm.copyIdentifier}' not found.`, 'error');
      return;
    }
    const loan = loans.find((l) => l.accession_number === copy.accession_number && ['active', 'overdue'].includes(l.status));
    if (!loan) {
      showToast(`No active loan found for copy '${copy.accession_number}'.`, 'error');
      return;
    }

    // Close loan
    loan.status = 'returned';
    copy.condition = returnForm.condition;

    if (returnForm.condition === 'Good Condition') {
      copy.status = 'available';
    } else {
      copy.status = 'under_maintenance'; // Damaged copy cannot automatically become available
    }

    const member = members.find((m) => m.name === loan.member_name);
    if (member && member.activeLoans > 0) member.activeLoans -= 1;

    setActiveReceipt({
      type: 'RETURN',
      transactionId: `RET-${Date.now().toString().slice(-6)}`,
      bookTitle: loan.book_title,
      accessionNumber: copy.accession_number,
      memberName: loan.member_name,
      returnDate: new Date().toISOString().split('T')[0],
      condition: returnForm.condition,
      overdueFine: loan.status === 'overdue' ? '₹24.00' : '₹0.00',
      libraryName: 'Central Institutional Library',
    });
    setIsReturnModalOpen(false);
    setIsReceiptModalOpen(true);
    showToast(`Book '${loan.book_title}' returned successfully (${returnForm.condition}).`);
  };

  const handleRenewLoan = (loanId) => {
    const loan = loans.find((l) => l.id === loanId);
    if (!loan) return;
    if (loan.renewal_count >= 2) {
      showToast('Renewal limit reached (Maximum 2 renewals allowed).', 'error');
      return;
    }

    loan.renewal_count += 1;
    const currentDue = new Date(loan.due_date);
    loan.due_date = new Date(currentDue.getTime() + 14 * 86400000).toISOString().split('T')[0];
    loan.status = 'active';
    setLoans([...loans]);
    showToast(`Loan renewed! New due date: ${loan.due_date}`);
  };

  const handleAddBook = (e) => {
    e.preventDefault();
    if (!newBookForm.title || !newBookForm.primary_author) {
      showToast('Title and Primary Author are required.', 'error');
      return;
    }

    const newBook = {
      id: `book-${Date.now()}`,
      title: newBookForm.title.trim(),
      subtitle: 'Board & Academic Curriculum',
      isbn_13: newBookForm.isbn_13 || `97893${Date.now().toString().slice(-8)}`,
      primary_author: newBookForm.primary_author.trim(),
      publisher_name: newBookForm.publisher_name || 'Telugu Akademi',
      category_name: newBookForm.category_name,
      edition: '1st Edition',
      copies_count: Number(newBookForm.copies_count),
      available_copies: Number(newBookForm.copies_count),
      issued_copies: 0,
      reserved_copies: 0,
      shelf_location: newBookForm.shelf_location,
      rack_number: newBookForm.rack_number,
      is_reference_only: false,
      cover_image_url: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400',
    };

    // Auto generate copies
    const newCopies = [];
    for (let i = 1; i <= Number(newBookForm.copies_count); i++) {
      newCopies.push({
        id: `copy-${Date.now()}-${i}`,
        book_id: newBook.id,
        accession_number: `ACC-2026-${String(copies.length + i).padStart(4, '0')}`,
        barcode: `BC-${newBook.isbn_13}-${String(i).padStart(3, '0')}`,
        title: newBook.title,
        location: 'LIB-MAIN',
        shelf: newBook.shelf_location,
        condition: 'Good Condition',
        status: 'available',
      });
    }

    setBooks([newBook, ...books]);
    setCopies([...copies, ...newCopies]);
    setIsAddBookModalOpen(false);
    showToast(`Added '${newBook.title}' with ${newBookForm.copies_count} physical copies.`);
  };

  const handlePayFine = (fineId) => {
    const fine = fines.find((f) => f.id === fineId);
    if (!fine) return;
    fine.balance = 0;
    fine.status = 'paid';
    setFines([...fines]);
    showToast(`Fine ₹${fine.amount} cleared! Payment receipt generated.`);
  };

  const handleApproveAcquisition = (acqId) => {
    const acq = acquisitions.find((a) => a.id === acqId);
    if (!acq) return;
    acq.status = 'approved';
    setAcquisitions([...acquisitions]);
    showToast(`Acquisition request '${acq.title}' approved by Principal!`);
  };

  // Filtered Books
  const filteredBooks = useMemo(() => {
    if (!searchQuery) return books;
    const q = searchQuery.toLowerCase();
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.primary_author.toLowerCase().includes(q) ||
        b.category_name.toLowerCase().includes(q) ||
        b.isbn_13.includes(q)
    );
  }, [books, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Top Banner & Multi-Perspective Switcher */}
      <div className="bg-white rounded-xl shadow-sm border border-neutral-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary-900 text-white flex items-center justify-center shadow-md">
                <BookMarked className="w-6 h-6 text-accent-400" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-neutral-900 tracking-tight">
                  College Library Management System
                </h1>
                <p className="text-sm text-neutral-600">
                  Comprehensive Physical Book Catalogue, Circulation Desk, Digital E-Library & Student Services
                </p>
              </div>
            </div>
          </div>

          {/* Role Perspective Switcher Pill */}
          <div className="flex items-center gap-2 bg-neutral-100 p-1.5 rounded-xl border border-neutral-200">
            <span className="text-xs font-semibold uppercase text-neutral-500 px-2">Perspective:</span>
            <button
              onClick={() => {
                setRolePerspective('librarian');
                setActiveTab('dashboard');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                rolePerspective === 'librarian'
                  ? 'bg-primary-900 text-white shadow-sm'
                  : 'text-neutral-700 hover:text-neutral-900'
              }`}
            >
              Librarian Desk
            </button>
            <button
              onClick={() => {
                setRolePerspective('student');
                setActiveTab('student_portal');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                rolePerspective === 'student'
                  ? 'bg-primary-900 text-white shadow-sm'
                  : 'text-neutral-700 hover:text-neutral-900'
              }`}
            >
              Student Portal
            </button>
            <button
              onClick={() => {
                setRolePerspective('faculty');
                setActiveTab('faculty_portal');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                rolePerspective === 'faculty'
                  ? 'bg-primary-900 text-white shadow-sm'
                  : 'text-neutral-700 hover:text-neutral-900'
              }`}
            >
              Faculty Portal
            </button>
          </div>
        </div>

        {/* Notification Toast */}
        {notification && (
          <div
            className={`mt-4 p-3 rounded-lg text-sm flex items-center justify-between border ${
              notification.type === 'error'
                ? 'bg-danger-50 border-danger-200 text-danger-800'
                : 'bg-success-50 border-success-200 text-success-800'
            }`}
          >
            <div className="flex items-center gap-2">
              {notification.type === 'error' ? <AlertTriangle className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>{notification.message}</span>
            </div>
            <button onClick={() => setNotification(null)} className="text-xs font-bold hover:underline">
              Dismiss
            </button>
          </div>
        )}
      </div>

      {/* =========================================================================
          PERSPECTIVE 1: LIBRARIAN & ADMIN OPERATIONS
          ========================================================================= */}
      {rolePerspective === 'librarian' && (
        <div className="space-y-6">
          {/* Quick Action Bar & Navigation Tabs */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white p-4 rounded-xl border border-neutral-200">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: 'dashboard', label: 'Dashboard KPI', icon: TrendingUp },
                { key: 'circulation', label: 'Circulation Desk', icon: BookOpen },
                { key: 'catalogue', label: 'Catalogue & Books', icon: BookMarked },
                { key: 'copies', label: 'Physical Copies & Barcodes', icon: Barcode },
                { key: 'members', label: 'Library Members', icon: Users },
                { key: 'reservations', label: 'Reservations', icon: Clock },
                { key: 'fines', label: 'Overdue & Fines', icon: DollarSign },
                { key: 'acquisitions', label: 'Acquisitions', icon: Tag },
                { key: 'periodicals', label: 'Periodicals', icon: FileText },
                { key: 'digital', label: 'Digital Library', icon: Download },
                { key: 'inventory', label: 'Stock Audit', icon: Shield },
              ].map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.key}
                    onClick={() => setActiveTab(t.key)}
                    className={`flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-all ${
                      activeTab === t.key
                        ? 'bg-primary-900 text-white shadow-sm'
                        : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Quick Action Buttons */}
            <div className="flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsIssueModalOpen(true)}
                className="bg-emerald-700 hover:bg-emerald-800 text-white font-medium flex items-center gap-1.5 text-xs"
              >
                <ArrowRight className="w-3.5 h-3.5" />
                Issue Book
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setIsReturnModalOpen(true)}
                className="border-neutral-300 text-neutral-800 hover:bg-neutral-100 text-xs flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Return Book
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsScannerOpen(true)}
                className="text-xs flex items-center gap-1.5"
              >
                <QrCode className="w-3.5 h-3.5 text-accent-600" />
                Scan Barcode
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsAddBookModalOpen(true)}
                className="text-xs flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                Add Title
              </Button>
            </div>
          </div>

          {/* TAB 1: DASHBOARD KPIS */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Metric Cards Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="p-4 border-l-4 border-l-primary-800 bg-white shadow-sm">
                  <div className="text-xs font-semibold text-neutral-500 uppercase">Catalogue Titles</div>
                  <div className="text-2xl font-bold text-neutral-900 mt-1">{stats.totalTitles}</div>
                  <div className="text-xs text-neutral-600 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-success-600" />
                    Across 8 academic categories
                  </div>
                </Card>

                <Card className="p-4 border-l-4 border-l-emerald-600 bg-white shadow-sm">
                  <div className="text-xs font-semibold text-neutral-500 uppercase">Available Copies</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">{stats.available}</div>
                  <div className="text-xs text-neutral-600 mt-1">
                    Out of {stats.totalPhysical} total copies in stacks
                  </div>
                </Card>

                <Card className="p-4 border-l-4 border-l-amber-500 bg-white shadow-sm">
                  <div className="text-xs font-semibold text-neutral-500 uppercase">Currently Issued</div>
                  <div className="text-2xl font-bold text-amber-700 mt-1">{stats.issued}</div>
                  <div className="text-xs text-neutral-600 mt-1">
                    {stats.overdue > 0 ? (
                      <span className="text-danger-600 font-semibold">{stats.overdue} overdue loan(s)</span>
                    ) : (
                      'All loans on track'
                    )}
                  </div>
                </Card>

                <Card className="p-4 border-l-4 border-l-danger-600 bg-white shadow-sm">
                  <div className="text-xs font-semibold text-neutral-500 uppercase">Unpaid Fines</div>
                  <div className="text-2xl font-bold text-danger-700 mt-1">₹{stats.totalFines.toFixed(2)}</div>
                  <div className="text-xs text-neutral-600 mt-1">
                    From {fines.filter((f) => f.status === 'unpaid').length} fine assessments
                  </div>
                </Card>
              </div>

              {/* Collections & Fast Circulation Overview */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Active Library Locations */}
                <Card className="p-5 bg-white border border-neutral-200">
                  <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <Building className="w-4 h-4 text-primary-800" />
                    Library Locations & Collections
                  </h3>
                  <div className="space-y-3">
                    {locations.map((loc) => (
                      <div key={loc.id} className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-neutral-900">{loc.name}</div>
                          <div className="text-xs text-neutral-500">{loc.building} • {loc.floor}</div>
                        </div>
                        <Badge variant="success" size="sm">Active</Badge>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Active Loans Table */}
                <div className="lg:col-span-2">
                  <Card className="p-5 bg-white border border-neutral-200">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-primary-800" />
                        Current Active Loans
                      </h3>
                      <span className="text-xs text-neutral-500 font-medium">{loans.filter((l) => l.status !== 'returned').length} books in circulation</span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-neutral-100 text-neutral-600 font-semibold border-b border-neutral-200">
                          <tr>
                            <th className="p-2.5">Loan #</th>
                            <th className="p-2.5">Book Title</th>
                            <th className="p-2.5">Borrower</th>
                            <th className="p-2.5">Due Date</th>
                            <th className="p-2.5">Status</th>
                            <th className="p-2.5 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-200">
                          {loans.map((loan) => (
                            <tr key={loan.id} className="hover:bg-neutral-50">
                              <td className="p-2.5 font-mono text-neutral-700">{loan.loan_number}</td>
                              <td className="p-2.5">
                                <div className="font-semibold text-neutral-900">{loan.book_title}</div>
                                <div className="text-neutral-500 font-mono text-[11px]">{loan.accession_number}</div>
                              </td>
                              <td className="p-2.5">
                                <div className="font-medium text-neutral-900">{loan.member_name}</div>
                                <Badge variant="neutral" size="sm" className="capitalize text-[10px] mt-0.5">{loan.member_category}</Badge>
                              </td>
                              <td className="p-2.5 font-mono text-neutral-800">{loan.due_date}</td>
                              <td className="p-2.5">
                                {loan.status === 'overdue' ? (
                                  <Badge variant="danger" size="sm">Overdue</Badge>
                                ) : (
                                  <Badge variant="success" size="sm">Active</Badge>
                                )}
                              </td>
                              <td className="p-2.5 text-right">
                                <button
                                  onClick={() => handleRenewLoan(loan.id)}
                                  className="text-xs text-primary-800 font-semibold hover:underline"
                                >
                                  Renew
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CIRCULATION DESK (ONE-SCREEN WORKFLOW) */}
          {activeTab === 'circulation' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Issue Station */}
              <Card className="p-5 bg-white border border-neutral-200">
                <div className="flex items-center gap-2 mb-4 border-b border-neutral-200 pb-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                    <ArrowRight className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900 uppercase">Book Issue Station</h3>
                    <p className="text-xs text-neutral-500">Scan or enter accession number and select borrower</p>
                  </div>
                </div>

                <form onSubmit={handleIssueBook} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">Select Member</label>
                    <Select
                      value={issueForm.memberId}
                      onChange={(e) => setIssueForm({ ...issueForm, memberId: e.target.value })}
                      className="w-full text-xs"
                    >
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.member_number}) — {m.branch} [{m.status.toUpperCase()}]
                        </option>
                      ))}
                    </Select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Physical Copy Accession # or Barcode
                    </label>
                    <Input
                      type="text"
                      value={issueForm.copyIdentifier}
                      onChange={(e) => setIssueForm({ ...issueForm, copyIdentifier: e.target.value })}
                      placeholder="e.g. ACC-2026-0002 or BC-9788177091878-002"
                      className="text-xs font-mono"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">Librarian Notes</label>
                    <Input
                      type="text"
                      value={issueForm.notes}
                      onChange={(e) => setIssueForm({ ...issueForm, notes: e.target.value })}
                      placeholder="Optional notes or remarks"
                      className="text-xs"
                    />
                  </div>

                  <div className="pt-2">
                    <Button type="submit" variant="primary" className="w-full text-xs font-bold bg-emerald-700 hover:bg-emerald-800">
                      Confirm Issue & Generate Receipt
                    </Button>
                  </div>
                </form>
              </Card>

              {/* Return Station */}
              <Card className="p-5 bg-white border border-neutral-200">
                <div className="flex items-center gap-2 mb-4 border-b border-neutral-200 pb-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-800 flex items-center justify-center">
                    <RefreshCw className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-neutral-900 uppercase">Book Return Station</h3>
                    <p className="text-xs text-neutral-500">Scan returned copy, inspect condition & calculate fines</p>
                  </div>
                </div>

                <form onSubmit={handleReturnBook} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">
                      Returned Copy Accession # or Barcode
                    </label>
                    <Input
                      type="text"
                      value={returnForm.copyIdentifier}
                      onChange={(e) => setReturnForm({ ...returnForm, copyIdentifier: e.target.value })}
                      placeholder="e.g. ACC-2026-0001"
                      className="text-xs font-mono"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">Returned Copy Condition</label>
                    <Select
                      value={returnForm.condition}
                      onChange={(e) => setReturnForm({ ...returnForm, condition: e.target.value })}
                      className="w-full text-xs"
                    >
                      <option value="Good Condition">Good Condition (Return to Stacks)</option>
                      <option value="Minor Damage">Minor Damage (Needs Binding Check)</option>
                      <option value="Major Damage">Major Damage (Route to Maintenance)</option>
                      <option value="Missing Pages">Missing Pages (Route to Incident Review)</option>
                      <option value="Water Damage">Water Damage (Route to Maintenance)</option>
                      <option value="Lost">Lost by Member (Assessment)</option>
                    </Select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-neutral-700 mb-1">Inspection Notes</label>
                    <Input
                      type="text"
                      value={returnForm.notes}
                      onChange={(e) => setReturnForm({ ...returnForm, notes: e.target.value })}
                      placeholder="Inspection observations"
                      className="text-xs"
                    />
                  </div>

                  <div className="pt-2">
                    <Button type="submit" variant="primary" className="w-full text-xs font-bold">
                      Process Return & Close Loan
                    </Button>
                  </div>
                </form>
              </Card>
            </div>
          )}

          {/* TAB 3: BOOK CATALOGUE (MASTER TITLES) */}
          {activeTab === 'catalogue' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-neutral-200">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4 h-4 absolute left-3 top-2.5 text-neutral-400" />
                  <Input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by Title, Author, ISBN..."
                    className="pl-9 text-xs"
                  />
                </div>
                <div className="text-xs text-neutral-500 font-medium">
                  Showing {filteredBooks.length} of {books.length} titles
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredBooks.map((book) => (
                  <Card key={book.id} className="p-4 bg-white border border-neutral-200 flex flex-col justify-between hover:shadow-md transition-shadow">
                    <div>
                      <div className="flex gap-3">
                        <img
                          src={book.cover_image_url}
                          alt={book.title}
                          className="w-16 h-22 object-cover rounded shadow-sm border border-neutral-200"
                        />
                        <div className="flex-1 min-w-0">
                          <Badge variant="neutral" size="sm" className="mb-1 text-[10px]">{book.category_name}</Badge>
                          <h4 className="text-sm font-bold text-neutral-900 truncate" title={book.title}>
                            {book.title}
                          </h4>
                          <p className="text-xs text-neutral-600 truncate">{book.primary_author}</p>
                          <p className="text-[11px] text-neutral-500 mt-1">{book.publisher_name} • {book.edition}</p>
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                        <span className="text-neutral-500">ISBN: <span className="font-mono text-neutral-800">{book.isbn_13}</span></span>
                        <span className="text-neutral-500">Shelf: <span className="font-medium text-neutral-800">{book.shelf_location}</span></span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-neutral-100 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-block w-2 h-2 rounded-full bg-emerald-500"></span>
                        <span className="text-xs font-semibold text-neutral-800">
                          {book.available_copies} / {book.copies_count} Available
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            const sampleCopy = copies.find((c) => c.book_id === book.id) || copies[0];
                            setSelectedBarcodeCopy(sampleCopy);
                            setIsBarcodeModalOpen(true);
                          }}
                          className="p-1.5 rounded hover:bg-neutral-100 text-neutral-600 text-xs flex items-center gap-1"
                          title="Print Barcode Labels"
                        >
                          <Barcode className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: PHYSICAL COPIES & BARCODES */}
          {activeTab === 'copies' && (
            <Card className="p-5 bg-white border border-neutral-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-2">
                  <Barcode className="w-4 h-4 text-primary-800" />
                  Physical Inventory & Barcode Tracking
                </h3>
                <span className="text-xs text-neutral-500 font-medium">Total: {copies.length} copies</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-100 text-neutral-600 font-semibold border-b border-neutral-200">
                    <tr>
                      <th className="p-2.5">Accession Number</th>
                      <th className="p-2.5">Barcode</th>
                      <th className="p-2.5">Book Title</th>
                      <th className="p-2.5">Location & Shelf</th>
                      <th className="p-2.5">Condition</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 text-right">Label</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {copies.map((c) => (
                      <tr key={c.id} className="hover:bg-neutral-50">
                        <td className="p-2.5 font-mono font-bold text-neutral-900">{c.accession_number}</td>
                        <td className="p-2.5 font-mono text-neutral-600">{c.barcode}</td>
                        <td className="p-2.5 font-medium text-neutral-900">{c.title}</td>
                        <td className="p-2.5 text-neutral-600">{c.location} • {c.shelf}</td>
                        <td className="p-2.5 text-neutral-700">{c.condition}</td>
                        <td className="p-2.5">
                          {c.status === 'available' && <Badge variant="success" size="sm">Available</Badge>}
                          {c.status === 'issued' && <Badge variant="warning" size="sm">Issued</Badge>}
                          {c.status === 'reserved' && <Badge variant="info" size="sm">Reserved</Badge>}
                          {c.status === 'reference_only' && <Badge variant="neutral" size="sm">Reference Only</Badge>}
                          {c.status === 'under_maintenance' && <Badge variant="danger" size="sm">Under Maintenance</Badge>}
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            onClick={() => {
                              setSelectedBarcodeCopy(c);
                              setIsBarcodeModalOpen(true);
                            }}
                            className="p-1 rounded bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-semibold"
                          >
                            Print QR/Barcode
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 5: MEMBERS DIRECTORY */}
          {activeTab === 'members' && (
            <Card className="p-5 bg-white border border-neutral-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary-800" />
                  Library Members Registry
                </h3>
                <span className="text-xs text-neutral-500 font-medium">{members.length} registered members</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-100 text-neutral-600 font-semibold border-b border-neutral-200">
                    <tr>
                      <th className="p-2.5">Member ID</th>
                      <th className="p-2.5">Name</th>
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5">Branch / Dept</th>
                      <th className="p-2.5">Active Loans</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {members.map((m) => (
                      <tr key={m.id} className="hover:bg-neutral-50">
                        <td className="p-2.5 font-mono text-neutral-700">{m.member_number}</td>
                        <td className="p-2.5 font-semibold text-neutral-900">{m.name}</td>
                        <td className="p-2.5 capitalize">{m.category}</td>
                        <td className="p-2.5 text-neutral-600">{m.branch}</td>
                        <td className="p-2.5 font-mono font-medium">
                          {m.activeLoans} / {m.maxLoans} books
                        </td>
                        <td className="p-2.5">
                          {m.status === 'active' ? (
                            <Badge variant="success" size="sm">Active</Badge>
                          ) : (
                            <Badge variant="danger" size="sm">Suspended</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 6: RESERVATIONS */}
          {activeTab === 'reservations' && (
            <Card className="p-5 bg-white border border-neutral-200">
              <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary-800" />
                Book Reservations & Waitlist Priority Queue
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-100 text-neutral-600 font-semibold border-b border-neutral-200">
                    <tr>
                      <th className="p-2.5">Reservation #</th>
                      <th className="p-2.5">Book Title</th>
                      <th className="p-2.5">Member</th>
                      <th className="p-2.5">Queue Position</th>
                      <th className="p-2.5">Collection Window</th>
                      <th className="p-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {reservations.map((r) => (
                      <tr key={r.id} className="hover:bg-neutral-50">
                        <td className="p-2.5 font-mono font-bold text-neutral-900">{r.reservation_number}</td>
                        <td className="p-2.5 font-medium text-neutral-900">{r.book_title}</td>
                        <td className="p-2.5 text-neutral-700">{r.member_name}</td>
                        <td className="p-2.5 font-mono font-bold text-primary-800">#{r.queue_position}</td>
                        <td className="p-2.5 font-mono text-neutral-600">{r.deadline || 'Awaiting Copy'}</td>
                        <td className="p-2.5">
                          <Badge variant="info" size="sm">Available for Collection</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 7: FINES & PAYMENTS */}
          {activeTab === 'fines' && (
            <Card className="p-5 bg-white border border-neutral-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-2">
                  <DollarSign className="w-4 h-4 text-danger-700" />
                  Overdue Book Loans & Fine Collections
                </h3>
                <span className="text-xs text-neutral-500 font-medium">Outstanding: ₹{stats.totalFines.toFixed(2)}</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-100 text-neutral-600 font-semibold border-b border-neutral-200">
                    <tr>
                      <th className="p-2.5">Fine Ref</th>
                      <th className="p-2.5">Member</th>
                      <th className="p-2.5">Book Title / Reason</th>
                      <th className="p-2.5">Overdue Days</th>
                      <th className="p-2.5">Amount</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 text-right">Collect Payment</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {fines.map((f) => (
                      <tr key={f.id} className="hover:bg-neutral-50">
                        <td className="p-2.5 font-mono text-neutral-800">{f.fine_reference}</td>
                        <td className="p-2.5 font-semibold text-neutral-900">{f.member_name}</td>
                        <td className="p-2.5 text-neutral-700">{f.book_title} {f.reason && `(${f.reason})`}</td>
                        <td className="p-2.5 font-mono text-neutral-600">{f.overdue_days} days</td>
                        <td className="p-2.5 font-bold text-danger-700">₹{f.balance.toFixed(2)}</td>
                        <td className="p-2.5">
                          {f.status === 'paid' ? (
                            <Badge variant="success" size="sm">Paid</Badge>
                          ) : (
                            <Badge variant="danger" size="sm">Unpaid</Badge>
                          )}
                        </td>
                        <td className="p-2.5 text-right">
                          {f.status !== 'paid' && (
                            <button
                              onClick={() => handlePayFine(f.id)}
                              className="text-xs px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium shadow-sm"
                            >
                              Collect ₹{f.balance}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 8: ACQUISITIONS & PURCHASES */}
          {activeTab === 'acquisitions' && (
            <Card className="p-5 bg-white border border-neutral-200">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-2">
                  <Tag className="w-4 h-4 text-primary-800" />
                  Library Acquisition & Department Purchase Requests
                </h3>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => setIsAcquisitionModalOpen(true)}
                  className="text-xs font-semibold"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  New Purchase Request
                </Button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-100 text-neutral-600 font-semibold border-b border-neutral-200">
                    <tr>
                      <th className="p-2.5">Request #</th>
                      <th className="p-2.5">Title & Author</th>
                      <th className="p-2.5">Department</th>
                      <th className="p-2.5">Qty & Est. Cost</th>
                      <th className="p-2.5">Requested By</th>
                      <th className="p-2.5">Status</th>
                      <th className="p-2.5 text-right">Approval</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {acquisitions.map((a) => (
                      <tr key={a.id} className="hover:bg-neutral-50">
                        <td className="p-2.5 font-mono text-neutral-800">{a.request_number}</td>
                        <td className="p-2.5">
                          <div className="font-semibold text-neutral-900">{a.title}</div>
                          <div className="text-neutral-500 text-[11px]">{a.author}</div>
                        </td>
                        <td className="p-2.5 text-neutral-600">{a.department}</td>
                        <td className="p-2.5 font-mono">
                          {a.quantity} copies • ₹{(a.quantity * a.estimated_price).toFixed(2)}
                        </td>
                        <td className="p-2.5 text-neutral-700">{a.requested_by}</td>
                        <td className="p-2.5">
                          {a.status === 'approved' ? (
                            <Badge variant="success" size="sm">Approved</Badge>
                          ) : (
                            <Badge variant="warning" size="sm">Pending Review</Badge>
                          )}
                        </td>
                        <td className="p-2.5 text-right">
                          {a.status !== 'approved' && (
                            <button
                              onClick={() => handleApproveAcquisition(a.id)}
                              className="text-xs text-primary-800 font-bold hover:underline"
                            >
                              Approve
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {/* TAB 9: PERIODICALS & JOURNALS */}
          {activeTab === 'periodicals' && (
            <Card className="p-5 bg-white border border-neutral-200">
              <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary-800" />
                Periodicals, Academic Journals & Magazines
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {periodicals.map((p) => (
                  <div key={p.id} className="p-4 bg-neutral-50 rounded-lg border border-neutral-200 space-y-2">
                    <Badge variant="neutral" size="sm">{p.category}</Badge>
                    <h4 className="text-sm font-bold text-neutral-900 leading-snug">{p.title}</h4>
                    <p className="text-xs text-neutral-600">ISSN: <span className="font-mono">{p.issn}</span> • Frequency: {p.frequency}</p>
                    <div className="pt-2 border-t border-neutral-200 flex items-center justify-between text-xs text-neutral-500">
                      <span>{p.issuesCount} Received Issues</span>
                      <button
                        type="button"
                        onClick={() => {
                          setPeriodicals((prev) =>
                            prev.map((item) =>
                              item.id === p.id ? { ...item, issuesCount: Number(item.issuesCount || 0) + 1 } : item
                            )
                          );
                          setNotification({ type: 'success', text: `Logged new issue receipt for ${p.title}` });
                        }}
                        className="text-primary-800 font-bold hover:underline"
                      >
                        Log New Issue
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* TAB 10: DIGITAL LIBRARY */}
          {activeTab === 'digital' && (
            <Card className="p-5 bg-white border border-neutral-200">
              <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-4 flex items-center gap-2">
                <Download className="w-4 h-4 text-primary-800" />
                Digital E-Learning Resources & Online Repositories
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {digitalResources.map((d) => (
                  <div key={d.id} className="p-4 bg-neutral-50 rounded-xl border border-neutral-200 flex items-start justify-between">
                    <div>
                      <Badge variant="neutral" size="sm" className="mb-1 text-[10px]">{d.category}</Badge>
                      <h4 className="text-sm font-bold text-neutral-900">{d.title}</h4>
                      <p className="text-xs text-neutral-500 mt-1">{d.subject} • {d.size}</p>
                      <div className="flex items-center gap-2 mt-2">
                        <Badge variant="success" size="sm">{d.access}</Badge>
                        <span className="text-[11px] text-neutral-500">{d.downloads} downloads</span>
                      </div>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => showToast(`Opened digital e-resource: '${d.title}'`)}
                      className="text-xs flex items-center gap-1"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Access
                    </Button>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* TAB 11: INVENTORY STOCK AUDIT */}
          {activeTab === 'inventory' && (
            <Card className="p-5 bg-white border border-neutral-200">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-2">
                    <Shield className="w-4 h-4 text-primary-800" />
                    Physical Library Inventory Verification & Stock Audit
                  </h3>
                  <p className="text-xs text-neutral-500">Compare physical scanned shelf copies against system inventory</p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    setIsAuditModalOpen(true);
                  }}
                  className="text-xs"
                >
                  <Plus className="w-3.5 h-3.5 mr-1" />
                  New Audit Session
                </Button>
              </div>

              <div className="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-primary-900">AUDIT-2026-Q2-MAIN</span>
                    <h4 className="text-sm font-bold text-neutral-900">Q2 2026 Physics & Mathematics Collection Audit</h4>
                    <p className="text-xs text-neutral-500">Stacks Shelf A-01 to B-05 • Central Library</p>
                  </div>
                  <Badge variant="warning" size="sm">In Progress</Badge>
                </div>

                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-neutral-200 text-center">
                  <div className="bg-white p-2 rounded border border-neutral-200">
                    <div className="text-xs text-neutral-500">Expected</div>
                    <div className="text-base font-bold text-neutral-800">15</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-neutral-200">
                    <div className="text-xs text-neutral-500">Scanned</div>
                    <div className="text-base font-bold text-neutral-800">12</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-neutral-200">
                    <div className="text-xs text-neutral-500">Verified</div>
                    <div className="text-base font-bold text-emerald-700">10</div>
                  </div>
                  <div className="bg-white p-2 rounded border border-neutral-200">
                    <div className="text-xs text-neutral-500">Discrepancies</div>
                    <div className="text-base font-bold text-danger-700">2</div>
                  </div>
                </div>

                <div className="pt-2 flex justify-end gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      showToast('Barcode scanner attached to active audit session.');
                      setIsScannerOpen(true);
                    }}
                    className="text-xs"
                  >
                    Scan Shelves
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => showToast('Audit finalized! Missing copy reports generated for Principal review.')}
                    className="text-xs"
                  >
                    Finalize & Reconcile
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* =========================================================================
          PERSPECTIVE 2: STUDENT PORTAL SELF-SERVICE
          ========================================================================= */}
      {rolePerspective === 'student' && (
        <div className="space-y-6">
          {/* Student Library Digital Card */}
          <div className="bg-gradient-to-r from-primary-900 via-primary-800 to-primary-900 text-white rounded-2xl p-6 shadow-md border border-primary-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-widest text-accent-400 font-semibold">Student Library Membership Card</span>
                <h2 className="text-2xl font-bold mt-1">Rahul Sharma</h2>
                <p className="text-sm text-neutral-300">Junior Intermediate (MPC 1st Year) • Roll # 26-MPC-A-01</p>
                <div className="flex items-center gap-4 mt-3 text-xs text-neutral-300">
                  <span>Card #: <strong className="text-white font-mono">LIB-MEM-2026-STU-001</strong></span>
                  <span>Valid Until: <strong className="text-white">30 April 2027</strong></span>
                  <span>Borrowing Quota: <strong className="text-accent-400">1 / 3 Books</strong></span>
                </div>
              </div>

              <div className="bg-white p-3 rounded-xl shadow-sm text-neutral-900 text-center">
                <QrCode className="w-16 h-16 text-primary-900 mx-auto" />
                <span className="text-[10px] font-mono text-neutral-600 block mt-1">SCAN AT DESK</span>
              </div>
            </div>
          </div>

          {/* Currently Borrowed Books */}
          <Card className="p-5 bg-white border border-neutral-200">
            <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-3 flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-primary-800" />
              My Borrowed Books
            </h3>

            <div className="divide-y divide-neutral-200">
              <div className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                    <BookMarked className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-sm font-bold text-neutral-900">Concepts of Physics (Part 1 & 2)</h4>
                    <p className="text-xs text-neutral-500 font-mono">Accession: ACC-2026-0001 • Author: Dr. H. C. Verma</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-xs text-neutral-600">Issued: 20 Nov 2026</span>
                      <span className="text-xs font-semibold text-emerald-700">• Due: 04 Dec 2026 (5 days left)</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => showToast('Renewal requested for Concepts of Physics! Extended by 14 days.')}
                    className="text-xs font-semibold"
                  >
                    Request Renewal
                  </Button>
                </div>
              </div>
            </div>
          </Card>

          {/* Search Catalogue & Reserve Books */}
          <Card className="p-5 bg-white border border-neutral-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider flex items-center gap-2">
                <Search className="w-4 h-4 text-primary-800" />
                Search Book Catalogue & Reserve Copies
              </h3>
              <Input
                type="text"
                placeholder="Search by Title, Subject, Author..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-64 text-xs"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBooks.slice(0, 4).map((b) => (
                <div key={b.id} className="p-3 bg-neutral-50 rounded-xl border border-neutral-200 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={b.cover_image_url} alt={b.title} className="w-12 h-16 object-cover rounded shadow-sm border border-neutral-200" />
                    <div>
                      <h4 className="text-xs font-bold text-neutral-900">{b.title}</h4>
                      <p className="text-[11px] text-neutral-500">{b.primary_author}</p>
                      <span className="text-[10px] text-emerald-700 font-semibold">{b.available_copies} available</span>
                    </div>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => showToast(`Reservation confirmed for '${b.title}'! You are #1 in queue.`)}
                    className="text-xs font-semibold"
                  >
                    Reserve
                  </Button>
                </div>
              ))}
            </div>
          </Card>

          {/* Student Digital Learning Resources */}
          <Card className="p-5 bg-white border border-neutral-200">
            <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-3 flex items-center gap-2">
              <Download className="w-4 h-4 text-primary-800" />
              Digital Learning Resources & Model Papers
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {digitalResources.slice(0, 2).map((d) => (
                <div key={d.id} className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-bold text-neutral-900">{d.title}</h4>
                    <p className="text-[11px] text-neutral-500">{d.subject} • {d.size}</p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => showToast(`Downloaded: ${d.title}`)}
                    className="text-xs flex items-center gap-1"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </Button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================================
          PERSPECTIVE 3: FACULTY PORTAL SELF-SERVICE
          ========================================================================= */}
      {rolePerspective === 'faculty' && (
        <div className="space-y-6">
          {/* Faculty Library Privilege Card */}
          <div className="bg-gradient-to-r from-neutral-900 via-primary-950 to-neutral-900 text-white rounded-2xl p-6 shadow-md border border-neutral-700">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-widest text-accent-400 font-semibold">Faculty Academic Research Library Pass</span>
                <h2 className="text-2xl font-bold mt-1">Dr. G. V. Rao</h2>
                <p className="text-sm text-neutral-300">Department Coordinator & Lecturer in Mathematics</p>
                <div className="flex items-center gap-4 mt-3 text-xs text-neutral-300">
                  <span>Pass #: <strong className="text-white font-mono">LIB-MEM-2026-FAC-001</strong></span>
                  <span>Loan Period: <strong className="text-accent-400">30 Days</strong></span>
                  <span>Borrowing Quota: <strong className="text-accent-400">1 / 10 Books</strong></span>
                  <span>Fines: <strong className="text-emerald-400">Complimentary Exemption</strong></span>
                </div>
              </div>

              <div className="bg-white p-3 rounded-xl shadow-sm text-neutral-900 text-center">
                <QrCode className="w-16 h-16 text-primary-900 mx-auto" />
                <span className="text-[10px] font-mono text-neutral-600 block mt-1">FACULTY PASS</span>
              </div>
            </div>
          </div>

          {/* Book Acquisition Suggestion Form */}
          <Card className="p-5 bg-white border border-neutral-200">
            <div className="flex items-center gap-2 mb-4 border-b border-neutral-200 pb-3">
              <Tag className="w-4 h-4 text-primary-800" />
              <div>
                <h3 className="text-sm font-bold text-neutral-900 uppercase">Submit Book Acquisition Suggestion</h3>
                <p className="text-xs text-neutral-500">Recommend new titles or reference manuals for departmental purchase</p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                showToast(`Suggestion submitted for '${newAcqForm.title}'. Sent to Principal for approval!`);
                setNewAcqForm({ title: '', author: '', department: 'Department of Mathematics', quantity: 3, estimated_price: 650, reason_for_purchase: '' });
              }}
              className="grid grid-cols-1 md:grid-cols-2 gap-4"
            >
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Book Title</label>
                <Input
                  type="text"
                  value={newAcqForm.title}
                  onChange={(e) => setNewAcqForm({ ...newAcqForm, title: e.target.value })}
                  placeholder="e.g. Higher Algebra & Linear Transformations"
                  className="text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Author(s)</label>
                <Input
                  type="text"
                  value={newAcqForm.author}
                  onChange={(e) => setNewAcqForm({ ...newAcqForm, author: e.target.value })}
                  placeholder="Author or Editor Name"
                  className="text-xs"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Department</label>
                <Select
                  value={newAcqForm.department}
                  onChange={(e) => setNewAcqForm({ ...newAcqForm, department: e.target.value })}
                  className="w-full text-xs"
                >
                  <option value="Department of Mathematics">Department of Mathematics</option>
                  <option value="Department of Physics">Department of Physics</option>
                  <option value="Department of Chemistry">Department of Chemistry</option>
                  <option value="Department of Biology">Department of Biology</option>
                </Select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Academic Justification</label>
                <Input
                  type="text"
                  value={newAcqForm.reason_for_purchase}
                  onChange={(e) => setNewAcqForm({ ...newAcqForm, reason_for_purchase: e.target.value })}
                  placeholder="Why is this title needed for intermediate coursework?"
                  className="text-xs"
                  required
                />
              </div>

              <div className="md:col-span-2 flex justify-end">
                <Button type="submit" variant="primary" className="text-xs font-bold">
                  Submit Purchase Recommendation
                </Button>
              </div>
            </form>
          </Card>

          {/* Research Periodicals & Journals Access */}
          <Card className="p-5 bg-white border border-neutral-200">
            <h3 className="text-sm font-bold text-neutral-900 uppercase tracking-wider mb-3 flex items-center gap-2">
              <FileText className="w-4 h-4 text-primary-800" />
              Faculty Research Periodicals & Subscriptions
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {periodicals.map((p) => (
                <div key={p.id} className="p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                  <span className="text-[10px] font-bold uppercase text-accent-700">{p.category}</span>
                  <h4 className="text-xs font-bold text-neutral-900 mt-1">{p.title}</h4>
                  <p className="text-[11px] text-neutral-500">ISSN: {p.issn}</p>
                  <button
                    onClick={() => showToast(`Opened latest digital edition of ${p.title}`)}
                    className="text-xs text-primary-800 font-bold mt-2 hover:underline inline-flex items-center gap-1"
                  >
                    Read Journal Edition <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================================
          MODALS & PRINTABLE RECEIPTS
          ========================================================================= */}

      {/* 1. Barcode & QR Label Printing Modal */}
      {isBarcodeModalOpen && selectedBarcodeCopy && (
        <Modal
          isOpen={isBarcodeModalOpen}
          onClose={() => setIsBarcodeModalOpen(false)}
          title="Print Barcode & QR Identification Label"
        >
          <div className="space-y-4">
            <div className="p-5 border-2 border-dashed border-neutral-300 rounded-xl bg-white text-center">
              <div className="text-xs uppercase font-bold text-primary-900 tracking-wider">
                College Management Institutional Library
              </div>
              <div className="text-xs text-neutral-600 mt-0.5">{selectedBarcodeCopy.title}</div>

              {/* Barcode SVG Simulation */}
              <div className="my-4 py-2 bg-neutral-50 rounded border border-neutral-200 inline-block px-6">
                <div className="flex items-center justify-center gap-1 h-12">
                  {[4, 2, 6, 2, 8, 3, 2, 6, 4, 2, 8, 2, 4, 3, 6, 2, 8, 4].map((w, idx) => (
                    <div
                      key={idx}
                      className="bg-neutral-900 h-full"
                      style={{ width: `${w}px` }}
                    />
                  ))}
                </div>
                <div className="font-mono text-xs font-bold tracking-widest text-neutral-800 mt-1">
                  {selectedBarcodeCopy.barcode}
                </div>
              </div>

              <div className="flex items-center justify-center gap-6 text-xs text-neutral-700">
                <span>Accession: <strong className="font-mono">{selectedBarcodeCopy.accession_number}</strong></span>
                <span>Shelf: <strong>{selectedBarcodeCopy.shelf}</strong></span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsBarcodeModalOpen(false)}>
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  window.print();
                  showToast('Sent label to printer queue.');
                }}
                className="flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Label
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 2. Barcode Camera Scanner Simulator Modal */}
      {isScannerOpen && (
        <Modal
          isOpen={isScannerOpen}
          onClose={() => setIsScannerOpen(false)}
          title="Barcode & Accession Scanner"
        >
          <div className="space-y-4 text-center">
            <div className="p-8 bg-neutral-900 text-white rounded-xl relative overflow-hidden flex flex-col items-center justify-center">
              <div className="w-48 h-32 border-2 border-emerald-400 rounded-lg relative flex items-center justify-center">
                <div className="w-full h-0.5 bg-red-500 absolute animate-pulse"></div>
                <QrCode className="w-16 h-16 text-neutral-500 opacity-50" />
              </div>
              <p className="text-xs text-neutral-300 mt-3">Camera Scanner Active • Align book barcode in box</p>
            </div>

            <div className="text-left">
              <label className="block text-xs font-semibold text-neutral-700 mb-1">
                Or select simulated barcode from stacks:
              </label>
              <Select
                onChange={(e) => {
                  if (e.target.value) {
                    setIssueForm({ ...issueForm, copyIdentifier: e.target.value });
                    setReturnForm({ ...returnForm, copyIdentifier: e.target.value });
                    showToast(`Scanned copy: ${e.target.value}`);
                    setIsScannerOpen(false);
                  }
                }}
                className="w-full text-xs font-mono"
              >
                <option value="">-- Choose Sample Scanned Barcode --</option>
                {copies.map((c) => (
                  <option key={c.id} value={c.accession_number}>
                    {c.accession_number} ({c.barcode}) — {c.title}
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </Modal>
      )}

      {/* 3. Printable Issue / Return Transaction Receipt Modal */}
      {isReceiptModalOpen && activeReceipt && (
        <Modal
          isOpen={isReceiptModalOpen}
          onClose={() => setIsReceiptModalOpen(false)}
          title={activeReceipt.type === 'ISSUE' ? 'Official Book Issue Receipt' : 'Book Return Acknowledgement'}
        >
          <div className="space-y-4">
            <div className="p-6 bg-white border border-neutral-300 rounded-xl font-mono text-xs space-y-3">
              <div className="text-center pb-3 border-b border-neutral-300">
                <h3 className="font-bold text-sm tracking-wider uppercase text-neutral-900">INTERMEDIATE COLLEGE CENTRAL LIBRARY</h3>
                <p className="text-[11px] text-neutral-600">Official Circulation Transaction Slip</p>
                <span className="inline-block mt-1 bg-neutral-100 px-2 py-0.5 rounded text-[10px] font-bold">
                  REF: {activeReceipt.transactionId}
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex justify-between">
                  <span className="text-neutral-500">Member Name:</span>
                  <span className="font-bold text-neutral-900">{activeReceipt.memberName}</span>
                </div>
                {activeReceipt.memberNumber && (
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Card #:</span>
                    <span className="text-neutral-900">{activeReceipt.memberNumber}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-neutral-500">Book Title:</span>
                  <span className="font-bold text-neutral-900 text-right max-w-[200px] truncate">{activeReceipt.bookTitle}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-500">Accession #:</span>
                  <span className="font-bold text-neutral-900">{activeReceipt.accessionNumber}</span>
                </div>

                {activeReceipt.type === 'ISSUE' ? (
                  <>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Issue Date:</span>
                      <span className="text-neutral-900">{activeReceipt.issueDate}</span>
                    </div>
                    <div className="flex justify-between text-emerald-800 font-bold text-sm pt-1 border-t border-neutral-200">
                      <span>DUE DATE:</span>
                      <span>{activeReceipt.dueDate}</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Return Date:</span>
                      <span className="text-neutral-900">{activeReceipt.returnDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Return Condition:</span>
                      <span className="text-neutral-900">{activeReceipt.condition}</span>
                    </div>
                    <div className="flex justify-between font-bold pt-1 border-t border-neutral-200">
                      <span>Overdue Fine:</span>
                      <span>{activeReceipt.overdueFine}</span>
                    </div>
                  </>
                )}
              </div>

              <div className="pt-3 border-t border-neutral-300 text-center text-[10px] text-neutral-500">
                Please handle library resources with academic care.
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => setIsReceiptModalOpen(false)}>
                Done
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  window.print();
                  showToast('Slip printed.');
                }}
                className="flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                Print Slip
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* 4. Add Book Title Modal */}
      {isAddBookModalOpen && (
        <Modal
          isOpen={isAddBookModalOpen}
          onClose={() => setIsAddBookModalOpen(false)}
          title="Add New Book Title to Catalogue"
        >
          <form onSubmit={handleAddBook} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Book Title</label>
              <Input
                type="text"
                value={newBookForm.title}
                onChange={(e) => setNewBookForm({ ...newBookForm, title: e.target.value })}
                placeholder="e.g. Problems in General Physics"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Primary Author</label>
                <Input
                  type="text"
                  value={newBookForm.primary_author}
                  onChange={(e) => setNewBookForm({ ...newBookForm, primary_author: e.target.value })}
                  placeholder="e.g. I. E. Irodov"
                  required
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Publisher</label>
                <Input
                  type="text"
                  value={newBookForm.publisher_name}
                  onChange={(e) => setNewBookForm({ ...newBookForm, publisher_name: e.target.value })}
                  placeholder="e.g. Mir Publishers Moscow"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Category</label>
                <Select
                  value={newBookForm.category_name}
                  onChange={(e) => setNewBookForm({ ...newBookForm, category_name: e.target.value })}
                  className="w-full"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>{c.name}</option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">ISBN-13 (Optional)</label>
                <Input
                  type="text"
                  value={newBookForm.isbn_13}
                  onChange={(e) => setNewBookForm({ ...newBookForm, isbn_13: e.target.value })}
                  placeholder="e.g. 9788177091878"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Shelf Location</label>
                <Input
                  type="text"
                  value={newBookForm.shelf_location}
                  onChange={(e) => setNewBookForm({ ...newBookForm, shelf_location: e.target.value })}
                  placeholder="Shelf B-03"
                />
              </div>
              <div>
                <label className="block font-semibold text-neutral-700 mb-1">Initial Copies Count</label>
                <Input
                  type="number"
                  min="1"
                  max="50"
                  value={newBookForm.copies_count}
                  onChange={(e) => setNewBookForm({ ...newBookForm, copies_count: e.target.value })}
                  required
                />
              </div>
            </div>

            <div className="pt-3 border-t border-neutral-200 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsAddBookModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Add Title & Generate Accessions
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 5. Issue Book Modal Triggered from Quick Action */}
      {isIssueModalOpen && (
        <Modal
          isOpen={isIssueModalOpen}
          onClose={() => setIsIssueModalOpen(false)}
          title="Circulation: Issue Book Copy"
        >
          <form onSubmit={handleIssueBook} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Select Borrower</label>
              <Select
                value={issueForm.memberId}
                onChange={(e) => setIssueForm({ ...issueForm, memberId: e.target.value })}
                className="w-full"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.member_number}) — {m.branch} [{m.status}]
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Accession # or Barcode</label>
              <Input
                type="text"
                value={issueForm.copyIdentifier}
                onChange={(e) => setIssueForm({ ...issueForm, copyIdentifier: e.target.value })}
                placeholder="e.g. ACC-2026-0002"
                required
              />
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsIssueModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" className="bg-emerald-700 hover:bg-emerald-800">
                Confirm Issue
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* 6. Return Book Modal Triggered from Quick Action */}
      {isReturnModalOpen && (
        <Modal
          isOpen={isReturnModalOpen}
          onClose={() => setIsReturnModalOpen(false)}
          title="Circulation: Return Book Copy"
        >
          <form onSubmit={handleReturnBook} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Accession # or Barcode</label>
              <Input
                type="text"
                value={returnForm.copyIdentifier}
                onChange={(e) => setReturnForm({ ...returnForm, copyIdentifier: e.target.value })}
                placeholder="e.g. ACC-2026-0001"
                required
              />
            </div>

            <div>
              <label className="block font-semibold text-neutral-700 mb-1">Condition Inspection</label>
              <Select
                value={returnForm.condition}
                onChange={(e) => setReturnForm({ ...returnForm, condition: e.target.value })}
                className="w-full"
              >
                <option value="Good Condition">Good Condition</option>
                <option value="Minor Damage">Minor Damage</option>
                <option value="Major Damage">Major Damage</option>
                <option value="Missing Pages">Missing Pages</option>
                <option value="Water Damage">Water Damage</option>
                <option value="Lost">Lost</option>
              </Select>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsReturnModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Process Return
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
