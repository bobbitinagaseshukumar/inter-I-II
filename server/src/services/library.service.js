/**
-- =====================================================================
-- Library Management Domain Service
-- Module 12: Book Catalogue, Copies, Membership, Circulation Policies,
--            Issues, Returns, Renewals, Reservations, Overdue & Fines,
--            Lost/Damaged Incidents, Acquisitions, Periodicals,
--            Digital Resources & Inventory Stock Auditing
-- =====================================================================
*/

import { query, withTransaction, isConfigured } from '../database/index.js';
import { ApiError } from '../utils/apiError.js';

// =====================================================================
// IN-MEMORY DATA STORE FOR STANDALONE / TESTING OPERATION
// =====================================================================

let mockLibraries = [
  {
    id: 'lib-001',
    code: 'LIB-MAIN',
    name: 'Central Institutional Library',
    location_type: 'main',
    building: 'Dr. Sarvepalli Radhakrishnan Block',
    floor: '1st & 2nd Floor',
    room_number: 'Hall 101-105',
    contact_email: 'library@intercollege.edu',
    contact_phone: '+91 (040) 2345-6790',
    librarian_in_charge_name: 'Dr. V. Ramanathan, M.L.I.Sc.',
    operating_schedule: { mon_fri: '08:00 - 18:00', sat: '09:00 - 14:00', sun: 'closed' },
    is_active: true,
  },
  {
    id: 'lib-002',
    code: 'LIB-SCI',
    name: 'Science & Lab Reference Collection',
    location_type: 'department',
    building: 'Science Complex',
    floor: 'Ground Floor',
    room_number: 'Lab Wing B',
    contact_email: 'science.lib@intercollege.edu',
    contact_phone: '+91 (040) 2345-6791',
    librarian_in_charge_name: 'Mrs. K. Shailaja',
    operating_schedule: { mon_fri: '09:00 - 17:00', sat: '09:00 - 13:00', sun: 'closed' },
    is_active: true,
  },
  {
    id: 'lib-003',
    code: 'LIB-READ',
    name: 'Student Silent Reading Room',
    location_type: 'reading_room',
    building: 'Academic Block',
    floor: '3rd Floor',
    room_number: 'Room 304',
    contact_email: 'reading@intercollege.edu',
    contact_phone: '+91 (040) 2345-6792',
    librarian_in_charge_name: 'Mr. P. Srinivas',
    operating_schedule: { mon_fri: '07:30 - 20:00', sat: '08:00 - 18:00', sun: '09:00 - 13:00' },
    is_active: true,
  },
  {
    id: 'lib-004',
    code: 'LIB-DIGI',
    name: 'Digital E-Learning Resource Center',
    location_type: 'digital',
    building: 'Computer Science Center',
    floor: '1st Floor',
    room_number: 'Lab 2',
    contact_email: 'digital.library@intercollege.edu',
    contact_phone: '+91 (040) 2345-6793',
    librarian_in_charge_name: 'Mr. T. Rajesh',
    operating_schedule: { mon_fri: '08:30 - 17:30', sat: '09:00 - 13:00', sun: 'closed' },
    is_active: true,
  },
];

let mockCategories = [
  { id: 'cat-001', code: 'CAT-MATH', name: 'Mathematics', academic_level: 'Intermediate 1st & 2nd Year', description: 'Calculus, Trigonometry, Vectors & Coordinate Geometry', is_active: true },
  { id: 'cat-002', code: 'CAT-PHYS', name: 'Physics', academic_level: 'Intermediate 1st & 2nd Year', description: 'Mechanics, Thermal Physics, Optics & Electromagnetism', is_active: true },
  { id: 'cat-003', code: 'CAT-CHEM', name: 'Chemistry', academic_level: 'Intermediate 1st & 2nd Year', description: 'Organic, Inorganic & Physical Chemistry', is_active: true },
  { id: 'cat-004', code: 'CAT-BIO', name: 'Biology & Life Sciences', academic_level: 'Intermediate 1st & 2nd Year', description: 'Botany, Zoology & Molecular Biology', is_active: true },
  { id: 'cat-005', code: 'CAT-CS', name: 'Computer Science & IT', academic_level: 'All Levels', description: 'Programming, Data Structures, Python & Web Fundamentals', is_active: true },
  { id: 'cat-006', code: 'CAT-ENG', name: 'English & Literature', academic_level: 'Intermediate 1st & 2nd Year', description: 'English Grammar, Composition & Classical Literature', is_active: true },
  { id: 'cat-007', code: 'CAT-COMM', name: 'Commerce & Accountancy', academic_level: 'Intermediate 1st & 2nd Year', description: 'Financial Accounting, Economics & Commerce', is_active: true },
  { id: 'cat-008', code: 'CAT-COMPETITIVE', name: 'Competitive Exam Preparation', academic_level: 'Intermediate 2nd Year', description: 'IIT-JEE Main/Adv, NEET-UG, EAMCET & BITSAT modules', is_active: true },
  { id: 'cat-009', code: 'CAT-GK', name: 'General Knowledge & Encyclopedias', academic_level: 'All Levels', description: 'Yearbooks, General Studies & Britannica Collections', is_active: true },
  { id: 'cat-010', code: 'CAT-REF', name: 'Institutional Reference Volumes', academic_level: 'Faculty & Reference Only', description: 'Standard faculty manuals & archival reference texts', is_active: true },
];

let mockAuthors = [
  { id: 'aut-001', name: 'Dr. S. L. Loney', affiliation: 'Cambridge University Press' },
  { id: 'aut-002', name: 'Dr. H. C. Verma', affiliation: 'IIT Kanpur' },
  { id: 'aut-003', name: 'O. P. Tandon', affiliation: 'GRB Publications' },
  { id: 'aut-004', name: 'K. N. Bhatia & C. S. Mishra', affiliation: 'Trueman Biology' },
  { id: 'aut-005', name: 'Sumita Arora', affiliation: 'Dhanpat Rai & Co.' },
  { id: 'aut-006', name: 'I. E. Irodov', affiliation: 'Mir Publishers Moscow' },
];

let mockPublishers = [
  { id: 'pub-001', name: 'Bharati Bhawan Publishers', address: 'Patna / New Delhi', website: 'https://bharatibhawan.in' },
  { id: 'pub-002', name: 'G.R. Bathla & Sons', address: 'Meerut, Uttar Pradesh', website: 'https://grbathla.com' },
  { id: 'pub-003', name: 'Trueman Book Company', address: 'New Delhi', website: 'https://truemanbooks.com' },
  { id: 'pub-004', name: 'Dhanpat Rai & Co.', address: 'Daryaganj, New Delhi', website: 'https://dhanpatrai.com' },
  { id: 'pub-005', name: 'Cambridge University Press', address: 'Cambridge, UK', website: 'https://cambridge.org' },
  { id: 'pub-006', name: 'NCERT / Telugu Akademi', address: 'Hyderabad / New Delhi', website: 'https://ncert.nic.in' },
];

let mockBooks = [
  {
    id: 'book-001',
    title: 'Concepts of Physics (Part 1 & 2)',
    subtitle: 'Comprehensive Mechanics, Waves & Optics for Intermediate Students',
    isbn_10: '8177091875',
    isbn_13: '9788177091878',
    primary_author: 'Dr. H. C. Verma',
    co_authors: [],
    publisher_name: 'Bharati Bhawan Publishers',
    edition: '2024 Revised Edition',
    publication_year: 2024,
    language: 'English',
    category_id: 'cat-002',
    category_name: 'Physics',
    subject: 'Physics',
    description: 'Gold standard foundational textbook covering intermediate physical sciences with conceptual exercises and solved numerical problems.',
    keywords: ['physics', 'mechanics', 'optics', 'waves', 'jee-main'],
    page_count: 462,
    cover_image_url: 'https://images.unsplash.com/photo-1532012164546-f432f2e3777f?w=400',
    physical_format: 'Paperback',
    recommended_academic_level: 'Intermediate 1st & 2nd Year',
    shelf_location: 'Shelf B-03',
    rack_number: 'Rack 12',
    is_reference_only: false,
    is_restricted_circulation: false,
    is_archived: false,
    copies_count: 5,
    available_copies: 4,
    issued_copies: 1,
    reserved_copies: 0,
    created_at: new Date('2026-06-01T09:00:00Z').toISOString(),
  },
  {
    id: 'book-002',
    title: 'Plane Trigonometry & Coordinate Geometry',
    subtitle: 'Classical Mathematics for Senior Secondary & Engineering Aspirants',
    isbn_10: '9351762145',
    isbn_13: '9789351762140',
    primary_author: 'Dr. S. L. Loney',
    co_authors: [],
    publisher_name: 'Cambridge University Press',
    edition: 'Classic Reprint Edition',
    publication_year: 2023,
    language: 'English',
    category_id: 'cat-001',
    category_name: 'Mathematics',
    subject: 'Mathematics',
    description: 'Definitive analytical treatise on classical coordinate geometry, straight lines, circles, and conic sections.',
    keywords: ['trigonometry', 'coordinate-geometry', 'calculus', 'jee-advanced'],
    page_count: 380,
    cover_image_url: 'https://images.unsplash.com/photo-1543002588-bfa74002ed7e?w=400',
    physical_format: 'Paperback',
    recommended_academic_level: 'Intermediate 1st Year (MPC)',
    shelf_location: 'Shelf A-01',
    rack_number: 'Rack 04',
    is_reference_only: false,
    is_restricted_circulation: false,
    is_archived: false,
    copies_count: 4,
    available_copies: 3,
    issued_copies: 1,
    reserved_copies: 0,
    created_at: new Date('2026-06-01T09:00:00Z').toISOString(),
  },
  {
    id: 'book-003',
    title: 'A Textbook of Physical Chemistry',
    subtitle: 'Theory, Molecular Dynamics & Advanced Numerical Problems',
    isbn_10: '9382314567',
    isbn_13: '9789382314561',
    primary_author: 'O. P. Tandon',
    co_authors: ['Dr. A. S. Singh'],
    publisher_name: 'G.R. Bathla & Sons',
    edition: '18th Edition',
    publication_year: 2024,
    language: 'English',
    category_id: 'cat-003',
    category_name: 'Chemistry',
    subject: 'Chemistry',
    description: 'Thorough coverage of atomic structure, chemical thermodynamics, equilibrium, and electrochemistry.',
    keywords: ['chemistry', 'thermodynamics', 'equilibrium', 'electrochemistry'],
    page_count: 620,
    cover_image_url: 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400',
    physical_format: 'Hardcover',
    recommended_academic_level: 'Intermediate 2nd Year (MPC / BiPC)',
    shelf_location: 'Shelf C-02',
    rack_number: 'Rack 08',
    is_reference_only: false,
    is_restricted_circulation: false,
    is_archived: false,
    copies_count: 4,
    available_copies: 3,
    issued_copies: 0,
    reserved_copies: 1,
    created_at: new Date('2026-06-01T09:00:00Z').toISOString(),
  },
  {
    id: 'book-004',
    title: 'Trueman Elementary Biology (Vol 1 & 2)',
    subtitle: 'Board Curriculum & Medical Entrance Pre-requisites',
    isbn_10: '8187223549',
    isbn_13: '9788187223542',
    primary_author: 'K. N. Bhatia & C. S. Mishra',
    co_authors: [],
    publisher_name: 'Trueman Book Company',
    edition: '2024 Annual Edition',
    publication_year: 2024,
    language: 'English',
    category_id: 'cat-004',
    category_name: 'Biology & Life Sciences',
    subject: 'Biology',
    description: 'Comprehensive intermediate Botany and Zoology with high-resolution cellular diagrams and NEET question banks.',
    keywords: ['biology', 'botany', 'zoology', 'neet', 'genetics'],
    page_count: 780,
    cover_image_url: 'https://images.unsplash.com/photo-1532094349884-543bc11b234d?w=400',
    physical_format: 'Paperback',
    recommended_academic_level: 'Intermediate 1st & 2nd Year (BiPC)',
    shelf_location: 'Shelf D-01',
    rack_number: 'Rack 15',
    is_reference_only: false,
    is_restricted_circulation: false,
    is_archived: false,
    copies_count: 6,
    available_copies: 5,
    issued_copies: 1,
    reserved_copies: 0,
    created_at: new Date('2026-06-01T09:00:00Z').toISOString(),
  },
  {
    id: 'book-005',
    title: 'Computer Science with Python for Grade 11 & 12',
    subtitle: 'Data Structures, Algorithmic Thinking & MySQL Database Interfacing',
    isbn_10: '9389823450',
    isbn_13: '9789389823455',
    primary_author: 'Sumita Arora',
    co_authors: [],
    publisher_name: 'Dhanpat Rai & Co.',
    edition: '2025 Revised Edition',
    publication_year: 2025,
    language: 'English',
    category_id: 'cat-005',
    category_name: 'Computer Science & IT',
    subject: 'Computer Science',
    description: 'Standard textbook teaching computational thinking, Python syntax, file handling, and database integration.',
    keywords: ['python', 'algorithms', 'mysql', 'computer-science'],
    page_count: 512,
    cover_image_url: 'https://images.unsplash.com/photo-1517694712202-14dd9538aa97?w=400',
    physical_format: 'Paperback',
    recommended_academic_level: 'Intermediate 1st & 2nd Year',
    shelf_location: 'Shelf E-04',
    rack_number: 'Rack 20',
    is_reference_only: false,
    is_restricted_circulation: false,
    is_archived: false,
    copies_count: 4,
    available_copies: 4,
    issued_copies: 0,
    reserved_copies: 0,
    created_at: new Date('2026-06-01T09:00:00Z').toISOString(),
  },
  {
    id: 'book-006',
    title: 'Oxford English Reference Dictionary & Advanced Grammar Handbook',
    subtitle: 'Comprehensive English Lexicon & Stylistic Guide (Institutional Archive)',
    isbn_10: '0198600494',
    isbn_13: '9780198600497',
    primary_author: 'Oxford University Editorial Board',
    co_authors: [],
    publisher_name: 'Cambridge University Press',
    edition: '2nd Major Edition',
    publication_year: 2022,
    language: 'English',
    category_id: 'cat-010',
    category_name: 'Institutional Reference Volumes',
    subject: 'English Literature',
    description: 'Authoritative archival reference volume strictly reserved for on-premises consultation in the Main Library Reading Room.',
    keywords: ['dictionary', 'grammar', 'reference-only', 'lexicon'],
    page_count: 1240,
    cover_image_url: 'https://images.unsplash.com/photo-1456513080510-7bf3a84b82f8?w=400',
    physical_format: 'Hardcover',
    recommended_academic_level: 'Faculty & Reference Consultation Only',
    shelf_location: 'Reference Carrel 01',
    rack_number: 'Rack REF-01',
    is_reference_only: true,
    is_restricted_circulation: true,
    is_archived: false,
    copies_count: 2,
    available_copies: 2,
    issued_copies: 0,
    reserved_copies: 0,
    created_at: new Date('2026-06-01T09:00:00Z').toISOString(),
  },
];

let mockCopies = [
  // Copies for book-001 (Physics)
  {
    id: 'copy-001',
    book_id: 'book-001',
    accession_number: 'ACC-2026-0001',
    barcode: 'BC-9788177091878-001',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf B-03',
    rack_number: 'Rack 12',
    purchase_date: '2026-06-10',
    purchase_price: 450.0,
    funding_source: 'State Library Grant',
    condition: 'Good Condition',
    status: 'issued', // Issued to Rahul Sharma
  },
  {
    id: 'copy-002',
    book_id: 'book-001',
    accession_number: 'ACC-2026-0002',
    barcode: 'BC-9788177091878-002',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf B-03',
    rack_number: 'Rack 12',
    purchase_date: '2026-06-10',
    purchase_price: 450.0,
    funding_source: 'State Library Grant',
    condition: 'Good Condition',
    status: 'available',
  },
  {
    id: 'copy-003',
    book_id: 'book-001',
    accession_number: 'ACC-2026-0003',
    barcode: 'BC-9788177091878-003',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf B-03',
    rack_number: 'Rack 12',
    purchase_date: '2026-06-10',
    purchase_price: 450.0,
    funding_source: 'State Library Grant',
    condition: 'Good Condition',
    status: 'available',
  },
  {
    id: 'copy-004',
    book_id: 'book-001',
    accession_number: 'ACC-2026-0004',
    barcode: 'BC-9788177091878-004',
    library_location_id: 'lib-002',
    shelf_location: 'Science Wing Shelf 1',
    rack_number: 'Rack SC-01',
    purchase_date: '2026-06-10',
    purchase_price: 450.0,
    funding_source: 'Science Department Fund',
    condition: 'Good Condition',
    status: 'available',
  },
  {
    id: 'copy-005',
    book_id: 'book-001',
    accession_number: 'ACC-2026-0005',
    barcode: 'BC-9788177091878-005',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf B-03',
    rack_number: 'Rack 12',
    purchase_date: '2026-06-10',
    purchase_price: 450.0,
    funding_source: 'State Library Grant',
    condition: 'Good Condition',
    status: 'available',
  },

  // Copies for book-002 (Trigonometry)
  {
    id: 'copy-006',
    book_id: 'book-002',
    accession_number: 'ACC-2026-0006',
    barcode: 'BC-9789351762140-001',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf A-01',
    rack_number: 'Rack 04',
    purchase_date: '2026-06-12',
    purchase_price: 380.0,
    funding_source: 'College General Fund',
    condition: 'Good Condition',
    status: 'issued', // Issued to Faculty Dr. G. V. Rao
  },
  {
    id: 'copy-007',
    book_id: 'book-002',
    accession_number: 'ACC-2026-0007',
    barcode: 'BC-9789351762140-002',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf A-01',
    rack_number: 'Rack 04',
    purchase_date: '2026-06-12',
    purchase_price: 380.0,
    funding_source: 'College General Fund',
    condition: 'Good Condition',
    status: 'available',
  },
  {
    id: 'copy-008',
    book_id: 'book-002',
    accession_number: 'ACC-2026-0008',
    barcode: 'BC-9789351762140-003',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf A-01',
    rack_number: 'Rack 04',
    purchase_date: '2026-06-12',
    purchase_price: 380.0,
    funding_source: 'College General Fund',
    condition: 'Good Condition',
    status: 'available',
  },

  // Copies for book-003 (Chemistry)
  {
    id: 'copy-009',
    book_id: 'book-003',
    accession_number: 'ACC-2026-0009',
    barcode: 'BC-9789382314561-001',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf C-02',
    rack_number: 'Rack 08',
    purchase_date: '2026-06-14',
    purchase_price: 520.0,
    funding_source: 'College General Fund',
    condition: 'Good Condition',
    status: 'reserved', // Reserved for student collection
  },
  {
    id: 'copy-010',
    book_id: 'book-003',
    accession_number: 'ACC-2026-0010',
    barcode: 'BC-9789382314561-002',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf C-02',
    rack_number: 'Rack 08',
    purchase_date: '2026-06-14',
    purchase_price: 520.0,
    funding_source: 'College General Fund',
    condition: 'Good Condition',
    status: 'available',
  },

  // Copies for book-004 (Biology)
  {
    id: 'copy-011',
    book_id: 'book-004',
    accession_number: 'ACC-2026-0011',
    barcode: 'BC-9788187223542-001',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf D-01',
    rack_number: 'Rack 15',
    purchase_date: '2026-06-15',
    purchase_price: 650.0,
    funding_source: 'BiPC Lab Library Fund',
    condition: 'Good Condition',
    status: 'issued', // Overdue loan for demonstration
  },
  {
    id: 'copy-012',
    book_id: 'book-004',
    accession_number: 'ACC-2026-0012',
    barcode: 'BC-9788187223542-002',
    library_location_id: 'lib-001',
    shelf_location: 'Shelf D-01',
    rack_number: 'Rack 15',
    purchase_date: '2026-06-15',
    purchase_price: 650.0,
    funding_source: 'BiPC Lab Library Fund',
    condition: 'Good Condition',
    status: 'available',
  },

  // Copies for book-006 (Reference Only)
  {
    id: 'copy-013',
    book_id: 'book-006',
    accession_number: 'ACC-2026-REF-01',
    barcode: 'BC-9780198600497-001',
    library_location_id: 'lib-001',
    shelf_location: 'Reference Carrel 01',
    rack_number: 'Rack REF-01',
    purchase_date: '2026-06-05',
    purchase_price: 1800.0,
    funding_source: 'Principal Discretionary Endowment',
    condition: 'Good Condition',
    status: 'reference_only',
  },
];

let mockMemberships = [
  {
    id: 'mem-001',
    member_number: 'LIB-MEM-2026-STU-001',
    user_id: 'usr-stu-001',
    student_profile_id: 'stu-uuid-001',
    faculty_profile_id: null,
    member_name: 'Rahul Sharma',
    member_category: 'student',
    branch_name: 'MPC (Mathematics, Physics, Chemistry)',
    academic_year: '2026-2027',
    start_date: '2026-06-15',
    expiry_date: '2027-04-30',
    status: 'active',
    max_books_allowed: 3,
    current_active_loans_count: 1,
    contact_phone: '+91 98480 12345',
    college_email: 'rahul.sharma@student.intercollege.edu',
  },
  {
    id: 'mem-002',
    member_number: 'LIB-MEM-2026-FAC-001',
    user_id: 'usr-fac-001',
    student_profile_id: null,
    faculty_profile_id: 'fac-uuid-001',
    member_name: 'Dr. G. V. Rao',
    member_category: 'faculty',
    branch_name: 'Department of Mathematics',
    academic_year: '2026-2027',
    start_date: '2026-06-01',
    expiry_date: '2027-05-31',
    status: 'active',
    max_books_allowed: 10,
    current_active_loans_count: 1,
    contact_phone: '+91 98490 54321',
    college_email: 'gv.rao@intercollege.edu',
  },
  {
    id: 'mem-003',
    member_number: 'LIB-MEM-2026-STU-002',
    user_id: 'usr-stu-002',
    student_profile_id: 'stu-uuid-002',
    faculty_profile_id: null,
    member_name: 'Priyanka Reddy',
    member_category: 'student',
    branch_name: 'BiPC (Biology, Physics, Chemistry)',
    academic_year: '2026-2027',
    start_date: '2026-06-15',
    expiry_date: '2027-04-30',
    status: 'active',
    max_books_allowed: 3,
    current_active_loans_count: 1, // Has overdue book copy-011
    contact_phone: '+91 98481 98765',
    college_email: 'priyanka.reddy@student.intercollege.edu',
  },
  {
    id: 'mem-004',
    member_number: 'LIB-MEM-2026-STU-003',
    user_id: 'usr-stu-003',
    student_profile_id: 'stu-uuid-003',
    faculty_profile_id: null,
    member_name: 'Vikram Joshi',
    member_category: 'student',
    branch_name: 'MA (Mathematics, Arts)',
    academic_year: '2026-2027',
    start_date: '2026-06-15',
    expiry_date: '2027-04-30',
    status: 'suspended',
    suspension_reason: 'Unresolved lost book assessment ACC-2025-0891',
    max_books_allowed: 3,
    current_active_loans_count: 0,
    contact_phone: '+91 98482 11223',
    college_email: 'vikram.joshi@student.intercollege.edu',
  },
];

let mockCirculationPolicies = [
  {
    id: 'pol-001',
    code: 'POL-STU-STD',
    name: 'Standard Student Borrowing Policy',
    member_category: 'student',
    max_books_allowed: 3,
    loan_duration_days: 14,
    max_renewals: 2,
    renewal_duration_days: 14,
    grace_period_days: 2,
    fine_calculation_method: 'per_day',
    fine_amount_per_day: 2.0,
    max_fine_limit: 200.0,
    allow_reservations: true,
    allow_reference_borrowing: false,
    is_active: true,
  },
  {
    id: 'pol-002',
    code: 'POL-FAC-STD',
    name: 'Faculty Academic Research Policy',
    member_category: 'faculty',
    max_books_allowed: 10,
    loan_duration_days: 30,
    max_renewals: 4,
    renewal_duration_days: 30,
    grace_period_days: 7,
    fine_calculation_method: 'per_day',
    fine_amount_per_day: 0.0, // Complimentary for faculty
    max_fine_limit: 0.0,
    allow_reservations: true,
    allow_reference_borrowing: true, // Special faculty privilege
    is_active: true,
  },
  {
    id: 'pol-003',
    code: 'POL-STAFF-STD',
    name: 'Non-Teaching Staff Borrowing Policy',
    member_category: 'staff',
    max_books_allowed: 2,
    loan_duration_days: 14,
    max_renewals: 1,
    renewal_duration_days: 14,
    grace_period_days: 3,
    fine_calculation_method: 'per_day',
    fine_amount_per_day: 1.0,
    max_fine_limit: 100.0,
    allow_reservations: true,
    allow_reference_borrowing: false,
    is_active: true,
  },
];

let mockLoans = [
  {
    id: 'loan-001',
    loan_number: 'LN-2026-0001',
    copy_id: 'copy-001',
    book_id: 'book-001',
    membership_id: 'mem-001',
    user_id: 'usr-stu-001',
    book_title: 'Concepts of Physics (Part 1 & 2)',
    author: 'Dr. H. C. Verma',
    accession_number: 'ACC-2026-0001',
    barcode: 'BC-9788177091878-001',
    member_name: 'Rahul Sharma',
    member_category: 'student',
    issued_at: new Date(Date.now() - 5 * 86400000).toISOString(), // 5 days ago
    due_date: new Date(Date.now() + 9 * 86400000).toISOString(), // 9 days remaining
    returned_at: null,
    issued_by_name: 'Dr. V. Ramanathan',
    received_by_name: null,
    renewal_count: 0,
    last_renewed_at: null,
    status: 'active',
    return_condition: null,
    notes: 'Issued for regular semester coursework.',
    policy_snapshot: {
      loan_duration_days: 14,
      grace_period_days: 2,
      fine_amount_per_day: 2.0,
      max_renewals: 2,
      renewal_duration_days: 14,
    },
  },
  {
    id: 'loan-002',
    loan_number: 'LN-2026-0002',
    copy_id: 'copy-006',
    book_id: 'book-002',
    membership_id: 'mem-002',
    user_id: 'usr-fac-001',
    book_title: 'Plane Trigonometry & Coordinate Geometry',
    author: 'Dr. S. L. Loney',
    accession_number: 'ACC-2026-0006',
    barcode: 'BC-9789351762140-001',
    member_name: 'Dr. G. V. Rao',
    member_category: 'faculty',
    issued_at: new Date(Date.now() - 10 * 86400000).toISOString(),
    due_date: new Date(Date.now() + 20 * 86400000).toISOString(),
    returned_at: null,
    issued_by_name: 'Dr. V. Ramanathan',
    received_by_name: null,
    renewal_count: 0,
    last_renewed_at: null,
    status: 'active',
    return_condition: null,
    notes: 'Teaching reference allocation for Term 1.',
    policy_snapshot: {
      loan_duration_days: 30,
      grace_period_days: 7,
      fine_amount_per_day: 0.0,
      max_renewals: 4,
      renewal_duration_days: 30,
    },
  },
  {
    id: 'loan-003',
    loan_number: 'LN-2026-0003',
    copy_id: 'copy-011',
    book_id: 'book-004',
    membership_id: 'mem-003',
    user_id: 'usr-stu-002',
    book_title: 'Trueman Elementary Biology (Vol 1 & 2)',
    author: 'K. N. Bhatia & C. S. Mishra',
    accession_number: 'ACC-2026-0011',
    barcode: 'BC-9788187223542-001',
    member_name: 'Priyanka Reddy',
    member_category: 'student',
    issued_at: new Date(Date.now() - 25 * 86400000).toISOString(), // 25 days ago
    due_date: new Date(Date.now() - 11 * 86400000).toISOString(), // Overdue by 11 days
    returned_at: null,
    issued_by_name: 'Mrs. K. Shailaja',
    received_by_name: null,
    renewal_count: 0,
    last_renewed_at: null,
    status: 'overdue',
    return_condition: null,
    notes: 'Automatic reminder sent on due date.',
    policy_snapshot: {
      loan_duration_days: 14,
      grace_period_days: 2,
      fine_amount_per_day: 2.0,
      max_renewals: 2,
      renewal_duration_days: 14,
    },
  },
  {
    id: 'loan-004',
    loan_number: 'LN-2026-0004',
    copy_id: 'copy-002',
    book_id: 'book-001',
    membership_id: 'mem-001',
    user_id: 'usr-stu-001',
    book_title: 'Concepts of Physics (Part 1 & 2)',
    author: 'Dr. H. C. Verma',
    accession_number: 'ACC-2026-0002',
    barcode: 'BC-9788177091878-002',
    member_name: 'Rahul Sharma',
    member_category: 'student',
    issued_at: new Date('2026-06-18T10:00:00Z').toISOString(),
    due_date: new Date('2026-07-02T10:00:00Z').toISOString(),
    returned_at: new Date('2026-07-01T14:30:00Z').toISOString(),
    issued_by_name: 'Dr. V. Ramanathan',
    received_by_name: 'Dr. V. Ramanathan',
    renewal_count: 0,
    last_renewed_at: null,
    status: 'returned',
    return_condition: 'Good Condition',
    notes: 'Returned on time in pristine condition.',
    policy_snapshot: {
      loan_duration_days: 14,
      grace_period_days: 2,
      fine_amount_per_day: 2.0,
    },
  },
];

let mockLoanRenewals = [];

let mockReservations = [
  {
    id: 'res-001',
    reservation_number: 'RES-2026-0001',
    book_id: 'book-003',
    book_title: 'A Textbook of Physical Chemistry',
    author: 'O. P. Tandon',
    membership_id: 'mem-001',
    user_id: 'usr-stu-001',
    member_name: 'Rahul Sharma',
    member_category: 'student',
    preferred_location_id: 'lib-001',
    assigned_copy_id: 'copy-009',
    queue_position: 1,
    status: 'available_for_collection',
    collection_deadline: new Date(Date.now() + 2 * 86400000).toISOString(), // 48h window
    notified_at: new Date(Date.now() - 12 * 3600000).toISOString(),
    created_at: new Date(Date.now() - 3 * 86400000).toISOString(),
  },
];

let mockFines = [
  {
    id: 'fine-001',
    fine_reference: 'FINE-2026-0001',
    loan_id: 'loan-003',
    membership_id: 'mem-003',
    user_id: 'usr-stu-002',
    member_name: 'Priyanka Reddy',
    copy_accession: 'ACC-2026-0011',
    book_title: 'Trueman Elementary Biology (Vol 1 & 2)',
    fine_reason: 'Overdue Book Return',
    overdue_days: 11,
    rate_applied: 2.0,
    calculated_amount: 18.0, // (11 days - 2 grace days) * 2.00
    adjustment_amount: 0.0,
    waived_amount: 0.0,
    paid_amount: 0.0,
    balance_amount: 18.0,
    status: 'unpaid',
    created_at: new Date().toISOString(),
  },
  {
    id: 'fine-002',
    fine_reference: 'FINE-2026-0002',
    loan_id: null,
    membership_id: 'mem-004',
    user_id: 'usr-stu-003',
    member_name: 'Vikram Joshi',
    copy_accession: 'ACC-2025-0891',
    book_title: 'Principles of Economics (Senior Inter)',
    fine_reason: 'Lost Book Replacement Fee',
    overdue_days: 0,
    rate_applied: 0.0,
    calculated_amount: 350.0,
    adjustment_amount: 0.0,
    waived_amount: 0.0,
    paid_amount: 0.0,
    balance_amount: 350.0,
    status: 'unpaid',
    created_at: new Date('2026-06-20T10:00:00Z').toISOString(),
  },
];

let mockFinePayments = [];
let mockFineWaiverRequests = [
  {
    id: 'waive-001',
    fine_id: 'fine-001',
    fine_reference: 'FINE-2026-0001',
    membership_id: 'mem-003',
    member_name: 'Priyanka Reddy',
    waive_amount: 18.0,
    reason: 'Student hospitalized with viral fever for 10 days. Medical certificate submitted.',
    status: 'pending',
    requested_by_name: 'Mrs. K. Shailaja (Librarian)',
    reviewed_by_name: null,
    review_notes: null,
    created_at: new Date(Date.now() - 86400000).toISOString(),
  },
];

let mockResourceIncidents = [
  {
    id: 'inc-001',
    incident_number: 'INC-2026-0001',
    copy_id: 'copy-011',
    accession_number: 'ACC-2026-0011',
    book_title: 'Trueman Elementary Biology (Vol 1 & 2)',
    membership_id: 'mem-003',
    member_name: 'Priyanka Reddy',
    incident_category: 'Damaged by member',
    date_reported: '2026-06-25',
    description: 'Back cover binding torn and several pages loose in chapter on Photosynthesis.',
    assessed_cost: 120.0,
    status: 'under_investigation',
    resolution: 'Awaiting student return to assess whether reboundable or replacement fee required.',
    reported_by_name: 'Dr. V. Ramanathan',
    created_at: new Date('2026-06-25T11:00:00Z').toISOString(),
  },
];

let mockAcquisitionRequests = [
  {
    id: 'acq-001',
    request_number: 'ACQ-2026-0001',
    title: 'Advanced Inorganic Chemistry for Competitive Examinations',
    author: 'J. D. Lee / Sudarsan Guha',
    isbn: '9788126564613',
    publisher: 'Wiley India',
    subject: 'Chemistry',
    quantity: 5,
    estimated_price: 699.0,
    total_estimated: 3495.0,
    reason_for_purchase: 'Recommended by Board coordinator for JEE Advanced intensive coaching syllabus.',
    academic_requirement: 'Curriculum update for 2nd Year MPC senior section.',
    department_name: 'Department of Chemistry',
    branch_name: 'MPC',
    priority: 'high',
    requested_by_name: 'Prof. R. Narayana',
    status: 'approved',
    approval_stage: 'principal_approval',
    decision_notes: 'Approved under Annual Science Reference Allocation grant.',
    created_at: new Date('2026-06-10T11:00:00Z').toISOString(),
  },
  {
    id: 'acq-002',
    request_number: 'ACQ-2026-0002',
    title: 'Handbook of Plant Physiology & Cellular Morphology',
    author: 'Dr. Taiz & Dr. Zeiger',
    isbn: '9781605352558',
    publisher: 'Sinauer Associates',
    subject: 'Biology',
    quantity: 3,
    estimated_price: 1200.0,
    total_estimated: 3600.0,
    reason_for_purchase: 'Essential faculty lab reference for BiPC botany practical experiments.',
    academic_requirement: 'Lab practical accreditation requirements.',
    department_name: 'Department of Biology',
    branch_name: 'BiPC',
    priority: 'medium',
    requested_by_name: 'Dr. S. K. Lakshmi',
    status: 'submitted',
    approval_stage: 'librarian_review',
    decision_notes: 'Pending budget verification against Q2 department ceiling.',
    created_at: new Date('2026-06-18T14:30:00Z').toISOString(),
  },
];

let mockPurchaseOrders = [
  {
    id: 'po-001',
    po_number: 'PO-2026-0089',
    acquisition_request_id: 'acq-001',
    supplier: 'Academic Book Distributing Syndicate, Hyderabad',
    invoice_reference: 'INV-ABDS-2026-4421',
    purchase_date: '2026-06-20',
    quantity: 5,
    unit_cost: 650.0,
    total_cost: 3250.0,
    funding_source: 'Science Department Grant',
    delivery_status: 'received',
    received_date: '2026-06-25',
    created_at: new Date('2026-06-20T10:00:00Z').toISOString(),
  },
];

let mockPeriodicals = [
  {
    id: 'per-001',
    title: 'Current Science (Indian Academy of Sciences)',
    publisher: 'Current Science Association in collaboration with IASc',
    issn: '0011-3891',
    category: 'academic_journal',
    frequency: 'Bi-Weekly',
    supplier: 'IASc Bengaluru',
    subscription_cost: 2400.0,
    subscription_start_date: '2026-01-01',
    subscription_end_date: '2026-12-31',
    department_name: 'Science Complex',
    is_active: true,
  },
  {
    id: 'per-002',
    title: 'Science Reporter (NIScPR - CSIR)',
    publisher: 'National Institute of Science Communication, New Delhi',
    issn: '0036-8512',
    category: 'magazine',
    frequency: 'Monthly',
    supplier: 'CSIR Publications',
    subscription_cost: 750.0,
    subscription_start_date: '2026-01-01',
    subscription_end_date: '2026-12-31',
    department_name: 'Central Library',
    is_active: true,
  },
  {
    id: 'per-003',
    title: 'Competition Success Review (CSR)',
    publisher: 'Competition Review Pvt. Ltd.',
    issn: '0970-0013',
    category: 'magazine',
    frequency: 'Monthly',
    supplier: 'City News Agency',
    subscription_cost: 900.0,
    subscription_start_date: '2026-01-01',
    subscription_end_date: '2026-12-31',
    department_name: 'Reading Room',
    is_active: true,
  },
];

let mockPeriodicalIssues = [
  {
    id: 'per-iss-001',
    periodical_id: 'per-001',
    periodical_title: 'Current Science (Indian Academy of Sciences)',
    volume: 'Vol. 130',
    issue_number: 'Issue 11',
    publication_date: '2026-06-10',
    received_date: '2026-06-14',
    rack_location: 'Periodical Display Rack A-01',
    format: 'Physical',
    is_reference_only: true,
  },
  {
    id: 'per-iss-002',
    periodical_id: 'per-002',
    periodical_title: 'Science Reporter (NIScPR - CSIR)',
    volume: 'Vol. 63',
    issue_number: 'June 2026 Edition',
    publication_date: '2026-06-01',
    received_date: '2026-06-05',
    rack_location: 'Periodical Display Rack B-02',
    format: 'Physical',
    is_reference_only: true,
  },
];

let mockDigitalResources = [
  {
    id: 'dig-001',
    title: 'Board of Intermediate Education Model Question Papers & Detailed Solutions',
    author: 'State Academic Council',
    publisher: 'Telangana Board of Intermediate Education',
    description: 'Official 10-year question repository with marking schemes for MPC, BiPC, and MA streams.',
    subject: 'Intermediate Board Examinations',
    category: 'PDF Reference',
    resource_type: 'pdf',
    file_url: 'https://intercollege.edu/digital/bie-model-papers-2026.pdf',
    file_size_mb: 8.4,
    access_type: 'college_only',
    department_name: 'All Academic Streams',
    branch_name: 'All Streams',
    download_count: 1420,
    view_count: 3890,
    is_active: true,
    created_at: new Date('2026-06-01T09:00:00Z').toISOString(),
  },
  {
    id: 'dig-002',
    title: 'Interactive 3D Virtual Anatomy & Physiology Atlas',
    author: 'National Digital Library Consortium',
    publisher: 'Open Academic Resources Initiative',
    description: 'High-definition 3D biological dissections and physiological processes simulation viewer.',
    subject: 'Biology / Zoology',
    category: 'Educational Video',
    resource_type: 'video_link',
    external_access_url: 'https://ndl.gov.in/inter-biology-anatomy-viewer',
    external_usage_instructions: 'Accessible on all campus computer terminals using institutional single-sign-on credentials.',
    file_size_mb: null,
    access_type: 'licensed_external',
    department_name: 'Department of Biology',
    branch_name: 'BiPC',
    download_count: 480,
    view_count: 1650,
    is_active: true,
    created_at: new Date('2026-06-05T10:00:00Z').toISOString(),
  },
  {
    id: 'dig-003',
    title: 'Python for Collegiate Data Structures: Complete Lab Code Handbook',
    author: 'Faculty of Computer Science',
    publisher: 'Departmental Press',
    description: 'Exhaustive curated lab problem codes, time-complexity breakdowns, and sample datasets.',
    subject: 'Computer Science',
    category: 'Lecture Notes',
    resource_type: 'pdf',
    file_url: 'https://intercollege.edu/digital/cs-python-handbook-2026.pdf',
    file_size_mb: 4.2,
    access_type: 'public',
    department_name: 'Department of Computer Science',
    branch_name: 'MPC',
    download_count: 980,
    view_count: 2410,
    is_active: true,
    created_at: new Date('2026-06-12T11:00:00Z').toISOString(),
  },
  {
    id: 'dig-004',
    title: 'IIT-JEE Advanced Physics Concept Archives & Derivations',
    author: 'Faculty Mentorship Circle',
    publisher: 'Collegiate Competitive Prep Wing',
    description: 'Rigorous mathematical physics derivations and multivariable mechanics worksheets.',
    subject: 'Physics',
    category: 'E-Book',
    resource_type: 'pdf',
    file_url: 'https://intercollege.edu/digital/jee-physics-derivations-vol1.pdf',
    file_size_mb: 14.5,
    access_type: 'college_only',
    department_name: 'Department of Physics',
    branch_name: 'MPC',
    download_count: 670,
    view_count: 1890,
    is_active: true,
    created_at: new Date('2026-06-15T09:30:00Z').toISOString(),
  },
];

let mockInventorySessions = [
  {
    id: 'inv-001',
    session_code: 'AUDIT-2026-Q2-MAIN',
    session_name: 'Q2 2026 Physics & Mathematics Collection Audit',
    library_location_id: 'lib-001',
    library_name: 'Central Institutional Library',
    category_filter_name: 'Physics & Mathematics',
    shelf_filter: 'Shelf A-01 to B-05',
    status: 'in_progress',
    started_by_name: 'Dr. V. Ramanathan',
    total_expected_count: 15,
    scanned_count: 12,
    verified_count: 10,
    missing_count: 1,
    misplaced_count: 1,
    damaged_count: 0,
    discrepancies_count: 2,
    notes: 'Routine mid-year verification of core textbook racks.',
    created_at: new Date(Date.now() - 2 * 86400000).toISOString(),
    completed_at: null,
  },
];

let mockInventoryScans = [
  {
    id: 'scan-001',
    session_id: 'inv-001',
    scanned_barcode: 'BC-9788177091878-002',
    accession_number: 'ACC-2026-0002',
    book_title: 'Concepts of Physics (Part 1 & 2)',
    scanned_location: 'Shelf B-03',
    expected_location: 'Shelf B-03',
    verification_status: 'verified',
    scanned_by_name: 'Dr. V. Ramanathan',
    scanned_at: new Date(Date.now() - 3600000).toISOString(),
  },
  {
    id: 'scan-002',
    session_id: 'inv-001',
    scanned_barcode: 'BC-9789351762140-002',
    accession_number: 'ACC-2026-0007',
    book_title: 'Plane Trigonometry & Coordinate Geometry',
    scanned_location: 'Shelf B-03',
    expected_location: 'Shelf A-01',
    verification_status: 'misplaced',
    scanned_by_name: 'Dr. V. Ramanathan',
    scanned_at: new Date(Date.now() - 1800000).toISOString(),
  },
];

let mockAuditLogs = [];

// =====================================================================
// DOMAIN SERVICE IMPLEMENTATION
// =====================================================================

export class LibraryService {
  /**
   * Record library operational action in audit log
   */
  static recordAuditLog({ actor_id, action, entity_type, entity_id, details = {}, ip = '127.0.0.1' }) {
    const entry = {
      id: `audit-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
      actor_id,
      action,
      entity_type,
      entity_id,
      details,
      ip,
      created_at: new Date().toISOString(),
    };
    mockAuditLogs.unshift(entry);
    return entry;
  }

  // ===================================================================
  // 1. DASHBOARD & KPIS
  // ===================================================================

  static async getDashboardMetrics(filters = {}) {
    const totalTitles = mockBooks.filter((b) => !b.is_archived).length;
    const totalCopies = mockCopies.filter((c) => !c.is_deleted).length;
    const availableCopies = mockCopies.filter((c) => c.status === 'available').length;
    const issuedCopies = mockCopies.filter((c) => c.status === 'issued').length;
    const reservedCopies = mockCopies.filter((c) => c.status === 'reserved').length;
    const overdueCopies = mockLoans.filter((l) => l.status === 'overdue').length;
    const lostOrDamagedCopies = mockCopies.filter((c) => ['lost', 'damaged', 'under_maintenance'].includes(c.status)).length;
    const activeMembers = mockMemberships.filter((m) => m.status === 'active').length;
    const pendingReservations = mockReservations.filter((r) => ['requested', 'queued', 'available_for_collection'].includes(r.status)).length;
    
    const outstandingFines = mockFines
      .filter((f) => ['unpaid', 'partially_paid'].includes(f.status))
      .reduce((sum, f) => sum + Number(f.balance_amount || 0), 0);

    const recentAcquisitions = mockAcquisitionRequests.slice(0, 5);
    const recentActivity = mockLoans.slice(0, 8);

    return {
      totalTitles,
      totalCopies,
      availableCopies,
      issuedCopies,
      reservedCopies,
      overdueCopies,
      lostOrDamagedCopies,
      activeMembers,
      pendingReservations,
      outstandingFines,
      recentAcquisitions,
      recentActivity,
      circulationBreakdown: {
        available: availableCopies,
        issued: issuedCopies,
        reserved: reservedCopies,
        referenceOnly: mockCopies.filter((c) => c.status === 'reference_only').length,
        maintenance: lostOrDamagedCopies,
      },
    };
  }

  // ===================================================================
  // 2. LIBRARY LOCATIONS
  // ===================================================================

  static async getLibraries() {
    return [...mockLibraries];
  }

  static async getLibraryById(id) {
    const lib = mockLibraries.find((l) => l.id === id || l.code === id);
    if (!lib) throw new ApiError(404, 'Library location not found.');
    return lib;
  }

  static async createLibrary(data, actorId = null) {
    if (!data.name || !data.code) throw new ApiError(400, 'Library name and code are required.');
    if (mockLibraries.some((l) => l.code === data.code.toUpperCase())) {
      throw new ApiError(400, `Library location code '${data.code}' already exists.`);
    }

    const newLib = {
      id: `lib-${Date.now()}`,
      code: data.code.toUpperCase().trim(),
      name: data.name.trim(),
      location_type: data.location_type || 'department',
      building: data.building || '',
      floor: data.floor || '',
      room_number: data.room_number || '',
      contact_email: data.contact_email || '',
      contact_phone: data.contact_phone || '',
      librarian_in_charge_name: data.librarian_in_charge_name || 'Staff In-Charge',
      operating_schedule: data.operating_schedule || { mon_fri: '09:00 - 17:00', sat: '09:00 - 13:00', sun: 'closed' },
      is_active: data.is_active !== undefined ? Boolean(data.is_active) : true,
      created_at: new Date().toISOString(),
    };

    mockLibraries.push(newLib);
    this.recordAuditLog({ actor_id: actorId, action: 'LIBRARY_LOCATION_CREATED', entity_type: 'library', entity_id: newLib.id, details: newLib });
    return newLib;
  }

  // ===================================================================
  // 3. CATEGORIES & AUTHORS & PUBLISHERS
  // ===================================================================

  static async getCategories() {
    return [...mockCategories];
  }

  static async createCategory(data, actorId = null) {
    if (!data.name || !data.code) throw new ApiError(400, 'Category code and name are required.');
    if (mockCategories.some((c) => c.code === data.code.toUpperCase())) {
      throw new ApiError(400, `Category code '${data.code}' already exists.`);
    }

    const newCat = {
      id: `cat-${Date.now()}`,
      code: data.code.toUpperCase().trim(),
      name: data.name.trim(),
      academic_level: data.academic_level || 'Intermediate 1st & 2nd Year',
      description: data.description || '',
      is_active: true,
      created_at: new Date().toISOString(),
    };

    mockCategories.push(newCat);
    this.recordAuditLog({ actor_id: actorId, action: 'LIBRARY_CATEGORY_CREATED', entity_type: 'category', entity_id: newCat.id, details: newCat });
    return newCat;
  }

  static async getAuthors() {
    return [...mockAuthors];
  }

  static async getPublishers() {
    return [...mockPublishers];
  }

  // ===================================================================
  // 4. BOOK CATALOGUE MANAGEMENT
  // ===================================================================

  static async getBooks({ search = '', category = '', subject = '', availability = '', page = 1, limit = 50 }) {
    let results = [...mockBooks];

    if (search) {
      const q = search.toLowerCase().trim();
      results = results.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.primary_author.toLowerCase().includes(q) ||
          (b.isbn_10 && b.isbn_10.includes(q)) ||
          (b.isbn_13 && b.isbn_13.includes(q)) ||
          (b.publisher_name && b.publisher_name.toLowerCase().includes(q)) ||
          (b.keywords && b.keywords.some((k) => k.toLowerCase().includes(q)))
      );
    }

    if (category) {
      results = results.filter((b) => b.category_id === category || b.category_name === category);
    }

    if (subject) {
      results = results.filter((b) => b.subject.toLowerCase() === subject.toLowerCase());
    }

    if (availability === 'available') {
      results = results.filter((b) => b.available_copies > 0);
    } else if (availability === 'issued') {
      results = results.filter((b) => b.issued_copies > 0);
    }

    // Refresh copy counts on returned books
    results.forEach((b) => {
      const copies = mockCopies.filter((c) => c.book_id === b.id && !c.is_deleted);
      b.copies_count = copies.length;
      b.available_copies = copies.filter((c) => c.status === 'available').length;
      b.issued_copies = copies.filter((c) => c.status === 'issued').length;
      b.reserved_copies = copies.filter((c) => c.status === 'reserved').length;
    });

    return {
      books: results,
      totalCount: results.length,
      page: Number(page),
      limit: Number(limit),
    };
  }

  static async getBookById(id) {
    const book = mockBooks.find((b) => b.id === id);
    if (!book) throw new ApiError(404, 'Book title not found in catalogue.');

    const copies = mockCopies.filter((c) => c.book_id === book.id && !c.is_deleted);
    const loans = mockLoans.filter((l) => l.book_id === book.id);
    const reservations = mockReservations.filter((r) => r.book_id === book.id && ['requested', 'queued', 'available_for_collection'].includes(r.status));

    return {
      ...book,
      copies,
      copies_count: copies.length,
      available_copies: copies.filter((c) => c.status === 'available').length,
      issued_copies: copies.filter((c) => c.status === 'issued').length,
      reserved_copies: copies.filter((c) => c.status === 'reserved').length,
      circulationHistory: loans.slice(0, 10),
      activeReservations: reservations,
    };
  }

  static async createBook(data, actorId = null) {
    if (!data.title || !data.primary_author) {
      throw new ApiError(400, 'Book title and primary author are required.');
    }

    // Check duplicate ISBN if provided
    if (data.isbn_13) {
      const cleanIsbn = data.isbn_13.replace(/[-\s]/g, '');
      const exists = mockBooks.find((b) => b.isbn_13 && b.isbn_13.replace(/[-\s]/g, '') === cleanIsbn);
      if (exists) {
        throw new ApiError(400, `Book with ISBN-13 '${data.isbn_13}' already exists in catalogue (${exists.title}).`);
      }
    }

    const newBook = {
      id: `book-${Date.now()}`,
      title: data.title.trim(),
      subtitle: data.subtitle || '',
      isbn_10: data.isbn_10 || '',
      isbn_13: data.isbn_13 ? data.isbn_13.replace(/[-\s]/g, '') : '',
      primary_author: data.primary_author.trim(),
      co_authors: Array.isArray(data.co_authors) ? data.co_authors : [],
      publisher_name: data.publisher_name || 'College Academic Press',
      edition: data.edition || '1st Edition',
      publication_year: Number(data.publication_year) || 2026,
      language: data.language || 'English',
      category_id: data.category_id || 'cat-001',
      category_name: data.category_name || 'General Academic',
      subject: data.subject || 'General Studies',
      description: data.description || '',
      keywords: Array.isArray(data.keywords) ? data.keywords : [],
      page_count: Number(data.page_count) || 300,
      cover_image_url: data.cover_image_url || 'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=400',
      physical_format: data.physical_format || 'Paperback',
      recommended_academic_level: data.recommended_academic_level || 'Intermediate 1st & 2nd Year',
      shelf_location: data.shelf_location || 'General Stacks',
      rack_number: data.rack_number || 'Rack 01',
      is_reference_only: Boolean(data.is_reference_only),
      is_restricted_circulation: Boolean(data.is_restricted_circulation),
      is_archived: false,
      copies_count: 0,
      available_copies: 0,
      issued_copies: 0,
      reserved_copies: 0,
      created_at: new Date().toISOString(),
    };

    mockBooks.unshift(newBook);

    // If initial copies are requested
    if (data.initial_copies_count && Number(data.initial_copies_count) > 0) {
      const copyCount = Number(data.initial_copies_count);
      for (let i = 1; i <= copyCount; i++) {
        const accession = `ACC-2026-${String(mockCopies.length + 1).padStart(4, '0')}`;
        const barcode = `BC-${newBook.isbn_13 || 'BOOK'}-${String(i).padStart(3, '0')}`;
        mockCopies.push({
          id: `copy-${Date.now()}-${i}`,
          book_id: newBook.id,
          accession_number: accession,
          barcode,
          library_location_id: data.library_location_id || 'lib-001',
          shelf_location: newBook.shelf_location,
          rack_number: newBook.rack_number,
          purchase_date: new Date().toISOString().split('T')[0],
          purchase_price: Number(data.purchase_price) || 400.0,
          funding_source: data.funding_source || 'College Library Fund',
          condition: 'Good Condition',
          status: newBook.is_reference_only ? 'reference_only' : 'available',
        });
      }
      newBook.copies_count = copyCount;
      newBook.available_copies = newBook.is_reference_only ? 0 : copyCount;
    }

    this.recordAuditLog({ actor_id: actorId, action: 'BOOK_CREATED', entity_type: 'book', entity_id: newBook.id, details: newBook });
    return newBook;
  }

  static async updateBook(id, data, actorId = null) {
    const book = mockBooks.find((b) => b.id === id);
    if (!book) throw new ApiError(404, 'Book not found.');

    Object.assign(book, {
      ...data,
      updated_at: new Date().toISOString(),
    });

    this.recordAuditLog({ actor_id: actorId, action: 'BOOK_UPDATED', entity_type: 'book', entity_id: book.id, details: data });
    return book;
  }

  static async archiveBook(id, reason = 'Withdrawn from active collection', actorId = null) {
    const book = mockBooks.find((b) => b.id === id);
    if (!book) throw new ApiError(404, 'Book not found.');

    // Check if any physical copy is currently issued
    const activeLoans = mockLoans.filter((l) => l.book_id === id && ['active', 'overdue'].includes(l.status));
    if (activeLoans.length > 0) {
      throw new ApiError(400, `Cannot archive book. There are ${activeLoans.length} active loan(s) currently issued.`);
    }

    // Preservation rule: Never permanently delete a title with circulation history. Soft-archive only!
    book.is_archived = true;
    book.archived_at = new Date().toISOString();
    book.archived_reason = reason;

    // Set non-issued physical copies to archived
    mockCopies.filter((c) => c.book_id === id).forEach((c) => {
      c.status = 'archived';
    });

    this.recordAuditLog({ actor_id: actorId, action: 'BOOK_ARCHIVED', entity_type: 'book', entity_id: book.id, details: { reason } });
    return book;
  }

  // ===================================================================
  // 5. PHYSICAL BOOK COPIES & BARCODES
  // ===================================================================

  static async getCopies({ bookId = '', status = '', locationId = '', search = '' }) {
    let results = [...mockCopies];

    if (bookId) results = results.filter((c) => c.book_id === bookId);
    if (status) results = results.filter((c) => c.status === status);
    if (locationId) results = results.filter((c) => c.library_location_id === locationId);

    if (search) {
      const q = search.toLowerCase().trim();
      results = results.filter((c) => c.accession_number.toLowerCase().includes(q) || c.barcode.toLowerCase().includes(q));
    }

    // Enrich with book details
    return results.map((c) => {
      const book = mockBooks.find((b) => b.id === c.book_id);
      return {
        ...c,
        book_title: book ? book.title : 'Unknown Title',
        author: book ? book.primary_author : '',
        category: book ? book.category_name : '',
      };
    });
  }

  static async getCopyByBarcodeOrAccession(queryStr) {
    if (!queryStr) throw new ApiError(400, 'Barcode or Accession number is required.');
    const q = queryStr.trim();
    const copy = mockCopies.find((c) => c.barcode.toLowerCase() === q.toLowerCase() || c.accession_number.toLowerCase() === q.toLowerCase());
    if (!copy) throw new ApiError(404, `Physical copy '${queryStr}' not found in library inventory.`);

    const book = mockBooks.find((b) => b.id === copy.book_id);
    const activeLoan = mockLoans.find((l) => l.copy_id === copy.id && ['active', 'overdue'].includes(l.status));

    return {
      ...copy,
      book,
      activeLoan: activeLoan || null,
    };
  }

  static async addCopy(data, actorId = null) {
    if (!data.book_id) throw new ApiError(400, 'book_id is required.');
    const book = mockBooks.find((b) => b.id === data.book_id);
    if (!book) throw new ApiError(404, 'Book title not found in catalogue.');

    const accession = data.accession_number || `ACC-2026-${String(mockCopies.length + 1).padStart(4, '0')}`;
    if (mockCopies.some((c) => c.accession_number === accession)) {
      throw new ApiError(400, `Accession number '${accession}' already exists.`);
    }

    const barcode = data.barcode || `BC-${book.isbn_13 || 'BOOK'}-${String(mockCopies.length + 1).padStart(3, '0')}`;

    const newCopy = {
      id: `copy-${Date.now()}`,
      book_id: book.id,
      accession_number: accession,
      barcode,
      library_location_id: data.library_location_id || 'lib-001',
      shelf_location: data.shelf_location || book.shelf_location,
      rack_number: data.rack_number || book.rack_number,
      purchase_date: data.purchase_date || new Date().toISOString().split('T')[0],
      purchase_price: Number(data.purchase_price) || 450.0,
      funding_source: data.funding_source || 'College Library Fund',
      condition: data.condition || 'Good Condition',
      status: book.is_reference_only ? 'reference_only' : 'available',
      created_at: new Date().toISOString(),
    };

    mockCopies.push(newCopy);
    this.recordAuditLog({ actor_id: actorId, action: 'COPY_ADDED', entity_type: 'book_copy', entity_id: newCopy.id, details: newCopy });
    return newCopy;
  }

  // ===================================================================
  // 6. LIBRARY MEMBERSHIP MANAGEMENT
  // ===================================================================

  static async getMembers({ search = '', category = '', status = '', page = 1, limit = 50 }) {
    let results = [...mockMemberships];

    if (search) {
      const q = search.toLowerCase().trim();
      results = results.filter(
        (m) =>
          m.member_name.toLowerCase().includes(q) ||
          m.member_number.toLowerCase().includes(q) ||
          (m.college_email && m.college_email.toLowerCase().includes(q)) ||
          (m.contact_phone && m.contact_phone.includes(q))
      );
    }

    if (category) results = results.filter((m) => m.member_category === category);
    if (status) results = results.filter((m) => m.status === status);

    // Refresh active loans count
    results.forEach((m) => {
      m.current_active_loans_count = mockLoans.filter((l) => l.membership_id === m.id && ['active', 'overdue'].includes(l.status)).length;
    });

    return {
      members: results,
      totalCount: results.length,
      page: Number(page),
      limit: Number(limit),
    };
  }

  static async getMemberById(id) {
    const member = mockMemberships.find((m) => m.id === id || m.member_number === id || m.user_id === id);
    if (!member) throw new ApiError(404, 'Library member not found.');

    const activeLoans = mockLoans.filter((l) => l.membership_id === member.id && ['active', 'overdue'].includes(l.status));
    const loanHistory = mockLoans.filter((l) => l.membership_id === member.id);
    const reservations = mockReservations.filter((r) => r.membership_id === member.id);
    const fines = mockFines.filter((f) => f.membership_id === member.id);

    return {
      ...member,
      current_active_loans_count: activeLoans.length,
      activeLoans,
      loanHistory: loanHistory.slice(0, 15),
      reservations,
      fines,
      totalOutstandingFines: fines.filter((f) => ['unpaid', 'partially_paid'].includes(f.status)).reduce((acc, f) => acc + Number(f.balance_amount), 0),
    };
  }

  static async createMembership(data, actorId = null) {
    if (!data.user_id || !data.member_name || !data.member_category) {
      throw new ApiError(400, 'user_id, member_name and member_category are required.');
    }

    const existing = mockMemberships.find((m) => m.user_id === data.user_id);
    if (existing) {
      throw new ApiError(400, `User already has a library membership (${existing.member_number}).`);
    }

    const memberNum = `LIB-MEM-2026-${data.member_category.toUpperCase().slice(0, 3)}-${String(mockMemberships.length + 1).padStart(4, '0')}`;
    const maxBooks = data.member_category === 'faculty' ? 10 : 3;
    const expiry = new Date();
    expiry.setFullYear(expiry.getFullYear() + 1);

    const newMember = {
      id: `mem-${Date.now()}`,
      member_number: memberNum,
      user_id: data.user_id,
      student_profile_id: data.student_profile_id || null,
      faculty_profile_id: data.faculty_profile_id || null,
      member_name: data.member_name.trim(),
      member_category: data.member_category,
      branch_name: data.branch_name || 'General Stream',
      academic_year: '2026-2027',
      start_date: new Date().toISOString().split('T')[0],
      expiry_date: expiry.toISOString().split('T')[0],
      status: 'active',
      max_books_allowed: Number(data.max_books_allowed) || maxBooks,
      current_active_loans_count: 0,
      contact_phone: data.contact_phone || '',
      college_email: data.college_email || '',
      created_at: new Date().toISOString(),
    };

    mockMemberships.push(newMember);
    this.recordAuditLog({ actor_id: actorId, action: 'MEMBERSHIP_CREATED', entity_type: 'membership', entity_id: newMember.id, details: newMember });
    return newMember;
  }

  static async updateMembershipStatus(id, { status, reason }, actorId = null) {
    const member = mockMemberships.find((m) => m.id === id);
    if (!member) throw new ApiError(404, 'Member not found.');

    const allowed = ['active', 'suspended', 'expired', 'closed'];
    if (!allowed.includes(status)) throw new ApiError(400, `Invalid membership status '${status}'.`);

    member.status = status;
    if (reason) member.suspension_reason = reason;
    member.updated_at = new Date().toISOString();

    this.recordAuditLog({ actor_id: actorId, action: 'MEMBERSHIP_STATUS_CHANGED', entity_type: 'membership', entity_id: member.id, details: { status, reason } });
    return member;
  }

  // ===================================================================
  // 7. CIRCULATION POLICIES
  // ===================================================================

  static async getCirculationPolicies() {
    return [...mockCirculationPolicies];
  }

  static async resolvePolicyForMember(memberCategory) {
    const policy = mockCirculationPolicies.find((p) => p.member_category === memberCategory && p.is_active);
    return policy || mockCirculationPolicies[0];
  }

  // ===================================================================
  // 8. BOOK CIRCULATION: ISSUE MANAGEMENT
  // ===================================================================

  static async issueBook({ memberId, copyIdentifier, issuedByUserId = null, notes = '' }) {
    if (!memberId || !copyIdentifier) {
      throw new ApiError(400, 'Member ID and Book Copy (Accession # or Barcode) are required.');
    }

    // 1. Verify Member & Borrowing Eligibility
    const member = mockMemberships.find((m) => m.id === memberId || m.member_number === memberId);
    if (!member) throw new ApiError(404, 'Library membership not found.');

    if (member.status !== 'active') {
      throw new ApiError(400, `Cannot issue book: Membership is currently ${member.status.toUpperCase()} (${member.suspension_reason || 'Ineligible'}).`);
    }

    if (new Date(member.expiry_date) < new Date()) {
      throw new ApiError(400, `Cannot issue book: Membership expired on ${member.expiry_date}. Please renew membership first.`);
    }

    // Check outstanding unpaid fines limit
    const unpaidFines = mockFines
      .filter((f) => f.membership_id === member.id && ['unpaid', 'partially_paid'].includes(f.status))
      .reduce((sum, f) => sum + Number(f.balance_amount), 0);

    if (unpaidFines > 100) {
      throw new ApiError(400, `Cannot issue book: Member has ₹${unpaidFines.toFixed(2)} in outstanding library fines. Clearance required.`);
    }

    // 2. Resolve Policy & Loan Caps
    const policy = await this.resolvePolicyForMember(member.member_category);
    const activeLoans = mockLoans.filter((l) => l.membership_id === member.id && ['active', 'overdue'].includes(l.status));

    if (activeLoans.length >= policy.max_books_allowed) {
      throw new ApiError(400, `Borrowing quota reached: Member already has ${activeLoans.length} active loan(s) (Maximum allowed: ${policy.max_books_allowed}).`);
    }

    // 3. Find Physical Copy & Verify Availability
    const copy = mockCopies.find(
      (c) =>
        c.accession_number.toLowerCase() === copyIdentifier.trim().toLowerCase() ||
        c.barcode.toLowerCase() === copyIdentifier.trim().toLowerCase()
    );

    if (!copy) {
      throw new ApiError(404, `Physical copy '${copyIdentifier}' not found in inventory.`);
    }

    if (copy.is_deleted || copy.status === 'archived') {
      throw new ApiError(400, `Copy '${copy.accession_number}' is archived and not available for circulation.`);
    }

    if (copy.status === 'issued') {
      throw new ApiError(400, `Copy '${copy.accession_number}' is already issued to another member.`);
    }

    if (copy.status === 'reference_only' && !policy.allow_reference_borrowing) {
      throw new ApiError(400, `Copy '${copy.accession_number}' is classified as REFERENCE ONLY and cannot be borrowed.`);
    }

    if (['under_maintenance', 'damaged', 'lost'].includes(copy.status)) {
      throw new ApiError(400, `Copy '${copy.accession_number}' cannot be issued. Current condition status: ${copy.status.toUpperCase()}.`);
    }

    const book = mockBooks.find((b) => b.id === copy.book_id);

    // 4. Check Reservation Priority
    const activeReservation = mockReservations.find(
      (r) => r.book_id === book.id && ['requested', 'queued', 'available_for_collection'].includes(r.status)
    );

    if (activeReservation && activeReservation.membership_id !== member.id && copy.status === 'reserved') {
      throw new ApiError(400, `This copy is reserved for ${activeReservation.member_name} (Priority Queue Position #${activeReservation.queue_position}).`);
    }

    // 5. Calculate Due Date & Build Transaction
    const loanDurationDays = policy.loan_duration_days || 14;
    const issuedAt = new Date();
    const dueDate = new Date(issuedAt.getTime() + loanDurationDays * 86400000);

    const loanNumber = `LN-2026-${String(mockLoans.length + 1).padStart(4, '0')}`;

    const newLoan = {
      id: `loan-${Date.now()}`,
      loan_number: loanNumber,
      copy_id: copy.id,
      book_id: book.id,
      membership_id: member.id,
      user_id: member.user_id,
      book_title: book.title,
      author: book.primary_author,
      accession_number: copy.accession_number,
      barcode: copy.barcode,
      member_name: member.member_name,
      member_category: member.member_category,
      issued_at: issuedAt.toISOString(),
      due_date: dueDate.toISOString(),
      returned_at: null,
      issued_by_name: 'Dr. V. Ramanathan (Chief Librarian)',
      received_by_name: null,
      renewal_count: 0,
      last_renewed_at: null,
      status: 'active',
      return_condition: null,
      notes: notes || 'Standard counter issue',
      policy_snapshot: {
        loan_duration_days: policy.loan_duration_days,
        grace_period_days: policy.grace_period_days,
        fine_amount_per_day: policy.fine_amount_per_day,
        max_renewals: policy.max_renewals,
        renewal_duration_days: policy.renewal_duration_days,
      },
    };

    // 6. Atomic State Update
    copy.status = 'issued';
    mockLoans.unshift(newLoan);
    member.current_active_loans_count = (member.current_active_loans_count || 0) + 1;

    // Fulfill reservation if applicable
    if (activeReservation && activeReservation.membership_id === member.id) {
      activeReservation.status = 'collected';
    }

    this.recordAuditLog({
      actor_id: issuedByUserId,
      action: 'BOOK_ISSUED',
      entity_type: 'loan',
      entity_id: newLoan.id,
      details: { loanNumber, accession: copy.accession_number, member: member.member_name },
    });

    return {
      loan: newLoan,
      receipt: {
        transactionId: newLoan.loan_number,
        bookTitle: book.title,
        author: book.primary_author,
        accessionNumber: copy.accession_number,
        barcode: copy.barcode,
        memberName: member.member_name,
        memberNumber: member.member_number,
        issueDate: issuedAt.toISOString().split('T')[0],
        dueDate: dueDate.toISOString().split('T')[0],
        loanPeriodDays: loanDurationDays,
        libraryName: 'Central Institutional Library',
      },
    };
  }

  // ===================================================================
  // 9. BOOK CIRCULATION: RETURN MANAGEMENT
  // ===================================================================

  static async returnBook({ copyIdentifier, returnCondition = 'Good Condition', receivedByUserId = null, notes = '' }) {
    if (!copyIdentifier) throw new ApiError(400, 'Accession number or Barcode is required.');

    const q = copyIdentifier.trim().toLowerCase();
    const copy = mockCopies.find((c) => c.accession_number.toLowerCase() === q || c.barcode.toLowerCase() === q);
    if (!copy) throw new ApiError(404, `Physical copy '${copyIdentifier}' not found in inventory.`);

    // Find active loan
    const loan = mockLoans.find((l) => l.copy_id === copy.id && ['active', 'overdue'].includes(l.status));
    if (!loan) {
      throw new ApiError(400, `Copy '${copy.accession_number}' does not have an active loan. Current status: ${copy.status.toUpperCase()}.`);
    }

    const returnTime = new Date();
    const dueDate = new Date(loan.due_date);
    const msDiff = returnTime.getTime() - dueDate.getTime();
    const overdueDays = msDiff > 0 ? Math.ceil(msDiff / 86400000) : 0;

    // Calculate fine according to loan's snapshot policy
    const policySnapshot = loan.policy_snapshot || { grace_period_days: 2, fine_amount_per_day: 2.0 };
    const graceDays = policySnapshot.grace_period_days || 0;
    const ratePerDay = policySnapshot.fine_amount_per_day || 0;

    let fineCalculated = 0;
    let fineRecord = null;

    if (overdueDays > graceDays && ratePerDay > 0) {
      const chargeableDays = overdueDays - graceDays;
      fineCalculated = chargeableDays * ratePerDay;
      const maxFine = policySnapshot.max_fine_limit || 200.0;
      if (fineCalculated > maxFine) fineCalculated = maxFine;

      fineRecord = {
        id: `fine-${Date.now()}`,
        fine_reference: `FINE-2026-${String(mockFines.length + 1).padStart(4, '0')}`,
        loan_id: loan.id,
        membership_id: loan.membership_id,
        user_id: loan.user_id,
        member_name: loan.member_name,
        copy_accession: copy.accession_number,
        book_title: loan.book_title,
        fine_reason: 'Overdue Book Return',
        overdue_days: overdueDays,
        rate_applied: ratePerDay,
        calculated_amount: fineCalculated,
        adjustment_amount: 0.0,
        waived_amount: 0.0,
        paid_amount: 0.0,
        balance_amount: fineCalculated,
        status: 'unpaid',
        created_at: returnTime.toISOString(),
      };
      mockFines.unshift(fineRecord);
    }

    // Inspect condition
    copy.condition = returnCondition;
    if (['Minor Damage', 'Major Damage', 'Missing Pages', 'Water Damage'].includes(returnCondition)) {
      // Must NOT become available automatically!
      copy.status = 'under_maintenance';
    } else if (returnCondition === 'Lost') {
      copy.status = 'lost';
    } else {
      // Check reservation waitlist: If someone is waiting, allocate to next in queue!
      const nextReservation = mockReservations.find(
        (r) => r.book_id === loan.book_id && ['requested', 'queued'].includes(r.status)
      );

      if (nextReservation) {
        copy.status = 'reserved';
        nextReservation.status = 'available_for_collection';
        nextReservation.assigned_copy_id = copy.id;
        nextReservation.collection_deadline = new Date(returnTime.getTime() + 2 * 86400000).toISOString();
        nextReservation.notified_at = returnTime.toISOString();
      } else {
        copy.status = 'available';
      }
    }

    // Close the loan
    loan.status = 'returned';
    loan.returned_at = returnTime.toISOString();
    loan.return_condition = returnCondition;
    loan.received_by_name = 'Dr. V. Ramanathan';
    loan.notes = notes || `Returned on ${returnTime.toISOString().split('T')[0]}`;

    // Update member active count
    const member = mockMemberships.find((m) => m.id === loan.membership_id);
    if (member && member.current_active_loans_count > 0) {
      member.current_active_loans_count -= 1;
    }

    this.recordAuditLog({
      actor_id: receivedByUserId,
      action: 'BOOK_RETURNED',
      entity_type: 'loan',
      entity_id: loan.id,
      details: { accession: copy.accession_number, overdueDays, fineCalculated, returnCondition },
    });

    return {
      success: true,
      loan,
      overdueDays,
      fineCalculated,
      fineRecord,
      copyStatus: copy.status,
      receipt: {
        returnReference: `RET-${Date.now().toString().slice(-6)}`,
        loanNumber: loan.loan_number,
        bookTitle: loan.book_title,
        accessionNumber: copy.accession_number,
        memberName: loan.member_name,
        returnDate: returnTime.toISOString().split('T')[0],
        overdueDays,
        fineAssessed: fineCalculated,
        condition: returnCondition,
      },
    };
  }

  // ===================================================================
  // 10. BOOK CIRCULATION: RENEWAL MANAGEMENT
  // ===================================================================

  static async renewBook({ loanId, requestedByUserId = null, channel = 'portal', reason = '' }) {
    const loan = mockLoans.find((l) => l.id === loanId || l.loan_number === loanId);
    if (!loan) throw new ApiError(404, 'Active loan record not found.');

    if (loan.status === 'returned') {
      throw new ApiError(400, 'Cannot renew a book that has already been returned.');
    }

    const policy = loan.policy_snapshot || { max_renewals: 2, renewal_duration_days: 14 };

    if ((loan.renewal_count || 0) >= policy.max_renewals) {
      throw new ApiError(400, `Renewal limit reached: Book has already been renewed ${loan.renewal_count} time(s) (Maximum allowed: ${policy.max_renewals}).`);
    }

    // Check if another member has an active waiting reservation
    const hasReservation = mockReservations.some(
      (r) => r.book_id === loan.book_id && ['requested', 'queued'].includes(r.status) && r.membership_id !== loan.membership_id
    );

    if (hasReservation) {
      throw new ApiError(400, 'Cannot renew book: Another student or faculty member has an active reservation waiting in queue.');
    }

    const currentDue = new Date(loan.due_date);
    const renewalDays = policy.renewal_duration_days || 14;
    const newDueDate = new Date(Math.max(Date.now(), currentDue.getTime()) + renewalDays * 86400000);

    const previousDue = loan.due_date;
    loan.due_date = newDueDate.toISOString();
    loan.renewal_count = (loan.renewal_count || 0) + 1;
    loan.last_renewed_at = new Date().toISOString();
    loan.status = 'active'; // clear overdue if renewed within permissible period

    mockLoanRenewals.push({
      id: `ren-${Date.now()}`,
      loan_id: loan.id,
      previous_due_date: previousDue,
      new_due_date: loan.due_date,
      renewal_channel: channel,
      reason,
      created_at: new Date().toISOString(),
    });

    this.recordAuditLog({
      actor_id: requestedByUserId,
      action: 'BOOK_RENEWED',
      entity_type: 'loan',
      entity_id: loan.id,
      details: { loanNumber: loan.loan_number, newDueDate: loan.due_date, renewalCount: loan.renewal_count },
    });

    return {
      loan,
      previousDueDate: previousDue,
      newDueDate: loan.due_date,
      renewalCount: loan.renewal_count,
      remainingRenewals: policy.max_renewals - loan.renewal_count,
    };
  }

  // ===================================================================
  // 11. BOOK RESERVATIONS AND WAITLIST QUEUE
  // ===================================================================

  static async getReservations({ memberId = '', status = '', bookId = '' }) {
    let list = [...mockReservations];
    if (memberId) list = list.filter((r) => r.membership_id === memberId || r.user_id === memberId);
    if (status) list = list.filter((r) => r.status === status);
    if (bookId) list = list.filter((r) => r.book_id === bookId);
    return list;
  }

  static async createReservation({ bookId, memberId, preferredLocationId = 'lib-001' }) {
    const book = mockBooks.find((b) => b.id === bookId);
    if (!book) throw new ApiError(404, 'Book not found.');

    const member = mockMemberships.find((m) => m.id === memberId || m.user_id === memberId);
    if (!member) throw new ApiError(404, 'Library member not found.');

    if (member.status !== 'active') {
      throw new ApiError(400, `Cannot reserve book: Membership is ${member.status}.`);
    }

    if (book.is_reference_only) {
      throw new ApiError(400, 'Reference only books cannot be reserved for circulation.');
    }

    // Check duplicate active reservation
    const duplicate = mockReservations.find(
      (r) => r.book_id === book.id && r.membership_id === member.id && ['requested', 'queued', 'available_for_collection'].includes(r.status)
    );
    if (duplicate) {
      throw new ApiError(400, `You already have an active reservation for '${book.title}' (Queue Position #${duplicate.queue_position}).`);
    }

    const currentQueued = mockReservations.filter((r) => r.book_id === book.id && ['requested', 'queued'].includes(r.status));
    const queuePos = currentQueued.length + 1;

    const resNumber = `RES-2026-${String(mockReservations.length + 1).padStart(4, '0')}`;

    const newRes = {
      id: `res-${Date.now()}`,
      reservation_number: resNumber,
      book_id: book.id,
      book_title: book.title,
      author: book.primary_author,
      membership_id: member.id,
      user_id: member.user_id,
      member_name: member.member_name,
      member_category: member.member_category,
      preferred_location_id: preferredLocationId,
      assigned_copy_id: null,
      queue_position: queuePos,
      status: 'queued',
      collection_deadline: null,
      notified_at: null,
      created_at: new Date().toISOString(),
    };

    mockReservations.push(newRes);
    return newRes;
  }

  static async cancelReservation(id, reason = 'Cancelled by member') {
    const res = mockReservations.find((r) => r.id === id);
    if (!res) throw new ApiError(404, 'Reservation record not found.');

    res.status = 'cancelled';
    res.cancellation_reason = reason;
    res.cancelled_at = new Date().toISOString();

    // Release assigned copy if it was held
    if (res.assigned_copy_id) {
      const copy = mockCopies.find((c) => c.id === res.assigned_copy_id);
      if (copy && copy.status === 'reserved') {
        copy.status = 'available';
      }
    }

    return res;
  }

  // ===================================================================
  // 12. OVERDUE & FINE MANAGEMENT
  // ===================================================================

  static async getFines({ memberId = '', status = '', search = '' }) {
    let list = [...mockFines];
    if (memberId) list = list.filter((f) => f.membership_id === memberId || f.user_id === memberId);
    if (status) list = list.filter((f) => f.status === status);
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((f) => f.member_name.toLowerCase().includes(q) || f.fine_reference.toLowerCase().includes(q) || f.book_title.toLowerCase().includes(q));
    }
    return list;
  }

  static async recordFinePayment({ fineId, amountPaid, paymentMethod = 'cash', transactionRef = '', collectedByUserId = null, notes = '' }) {
    const fine = mockFines.find((f) => f.id === fineId || f.fine_reference === fineId);
    if (!fine) throw new ApiError(404, 'Fine record not found.');

    const payAmount = Number(amountPaid);
    if (isNaN(payAmount) || payAmount <= 0) throw new ApiError(400, 'Invalid payment amount.');

    if (payAmount > Number(fine.balance_amount)) {
      throw new ApiError(400, `Payment amount ₹${payAmount} exceeds outstanding balance of ₹${fine.balance_amount}.`);
    }

    fine.paid_amount = Number(fine.paid_amount || 0) + payAmount;
    fine.balance_amount = Number(fine.balance_amount) - payAmount;

    if (fine.balance_amount <= 0) {
      fine.balance_amount = 0;
      fine.status = 'paid';
    } else {
      fine.status = 'partially_paid';
    }

    const receiptNumber = `FPR-2026-${String(mockFinePayments.length + 1).padStart(4, '0')}`;
    const payment = {
      id: `fpay-${Date.now()}`,
      receipt_number: receiptNumber,
      fine_id: fine.id,
      membership_id: fine.membership_id,
      amount_paid: payAmount,
      payment_method: paymentMethod,
      transaction_reference: transactionRef || `OFFLINE-CASH-${Date.now().toString().slice(-6)}`,
      payment_date: new Date().toISOString(),
      collected_by_name: 'Dr. V. Ramanathan',
      notes,
    };
    mockFinePayments.push(payment);

    return {
      fine,
      payment,
      receipt: {
        receiptNumber,
        fineReference: fine.fine_reference,
        memberName: fine.member_name,
        amountPaid: payAmount,
        remainingBalance: fine.balance_amount,
        paymentDate: payment.payment_date,
        method: paymentMethod,
      },
    };
  }

  static async requestFineWaiver({ fineId, waiveAmount, reason, requestedByUserId = null }) {
    const fine = mockFines.find((f) => f.id === fineId || f.fine_reference === fineId);
    if (!fine) throw new ApiError(404, 'Fine record not found.');

    const amount = Number(waiveAmount);
    if (isNaN(amount) || amount <= 0 || amount > Number(fine.balance_amount)) {
      throw new ApiError(400, 'Invalid waiver amount requested.');
    }

    const waiver = {
      id: `waive-${Date.now()}`,
      fine_id: fine.id,
      fine_reference: fine.fine_reference,
      membership_id: fine.membership_id,
      member_name: fine.member_name,
      waive_amount: amount,
      reason: reason.trim(),
      status: 'pending',
      requested_by_name: 'Library Desk',
      reviewed_by_name: null,
      review_notes: null,
      created_at: new Date().toISOString(),
    };

    mockFineWaiverRequests.unshift(waiver);
    return waiver;
  }

  static async decideFineWaiver({ requestId, decision, reviewNotes = '', reviewedByUserId = null }) {
    const waiver = mockFineWaiverRequests.find((w) => w.id === requestId);
    if (!waiver) throw new ApiError(404, 'Waiver request not found.');

    if (!['approved', 'rejected'].includes(decision)) {
      throw new ApiError(400, "Decision must be 'approved' or 'rejected'.");
    }

    waiver.status = decision;
    waiver.reviewed_by_name = 'Principal Dr. K. Radhakrishnan';
    waiver.review_notes = reviewNotes;
    waiver.reviewed_at = new Date().toISOString();

    if (decision === 'approved') {
      const fine = mockFines.find((f) => f.id === waiver.fine_id);
      if (fine) {
        fine.waived_amount = Number(fine.waived_amount || 0) + Number(waiver.waive_amount);
        fine.balance_amount = Math.max(0, Number(fine.balance_amount) - Number(waiver.waive_amount));
        if (fine.balance_amount === 0) fine.status = 'waived';
      }
    }

    return waiver;
  }

  // ===================================================================
  // 13. LOST, DAMAGED & RESOURCE INCIDENTS
  // ===================================================================

  static async getIncidents() {
    return [...mockResourceIncidents];
  }

  static async reportIncident(data, actorId = null) {
    if (!data.copy_identifier || !data.description || !data.incident_category) {
      throw new ApiError(400, 'Copy identifier, category and description are required.');
    }

    const copy = await this.getCopyByBarcodeOrAccession(data.copy_identifier);
    const incidentNumber = `INC-2026-${String(mockResourceIncidents.length + 1).padStart(4, '0')}`;

    const incident = {
      id: `inc-${Date.now()}`,
      incident_number: incidentNumber,
      copy_id: copy.id,
      accession_number: copy.accession_number,
      book_title: copy.book.title,
      membership_id: data.membership_id || null,
      member_name: data.member_name || 'Unassigned / Shelf Discrepancy',
      incident_category: data.incident_category,
      date_reported: new Date().toISOString().split('T')[0],
      description: data.description,
      assessed_cost: Number(data.assessed_cost) || 0.0,
      status: 'under_investigation',
      resolution: data.resolution || 'Investigation initiated by Chief Librarian.',
      reported_by_name: 'Dr. V. Ramanathan',
      created_at: new Date().toISOString(),
    };

    mockResourceIncidents.unshift(incident);

    // Update copy condition and status
    if (['Lost by member', 'Missing from shelf', 'Missing during inventory'].includes(data.incident_category)) {
      copy.status = 'lost';
    } else {
      copy.status = 'damaged';
      copy.condition = data.incident_category;
    }

    return incident;
  }

  // ===================================================================
  // 14. ACQUISITIONS & BOOK PURCHASES
  // ===================================================================

  static async getAcquisitionRequests({ status = '', department = '' } = {}) {
    let list = [...mockAcquisitionRequests];
    if (status) list = list.filter((a) => a.status === status);
    return list;
  }

  static async createAcquisitionRequest(data, requestedByUserId = null) {
    if (!data.title || !data.author || !data.reason_for_purchase) {
      throw new ApiError(400, 'Title, author, and reason for purchase are required.');
    }

    const reqNum = `ACQ-2026-${String(mockAcquisitionRequests.length + 1).padStart(4, '0')}`;
    const qty = Number(data.quantity) || 1;
    const estPrice = Number(data.estimated_price) || 500.0;

    const newReq = {
      id: `acq-${Date.now()}`,
      request_number: reqNum,
      title: data.title.trim(),
      author: data.author.trim(),
      isbn: data.isbn || '',
      publisher: data.publisher || '',
      subject: data.subject || 'General Studies',
      quantity: qty,
      estimated_price: estPrice,
      total_estimated: qty * estPrice,
      reason_for_purchase: data.reason_for_purchase,
      academic_requirement: data.academic_requirement || 'Faculty recommendation for current semester',
      department_name: data.department_name || 'Academic Faculty',
      branch_name: data.branch_name || 'MPC',
      priority: data.priority || 'medium',
      requested_by_name: data.requested_by_name || 'Faculty Member',
      status: 'submitted',
      approval_stage: 'librarian_review',
      decision_notes: 'Under review by Library Acquisition Committee',
      created_at: new Date().toISOString(),
    };

    mockAcquisitionRequests.unshift(newReq);
    return newReq;
  }

  static async reviewAcquisitionRequest(id, { decision, notes = '' }) {
    const req = mockAcquisitionRequests.find((a) => a.id === id);
    if (!req) throw new ApiError(404, 'Acquisition request not found.');

    if (!['approved', 'rejected'].includes(decision)) {
      throw new ApiError(400, "Decision must be 'approved' or 'rejected'.");
    }

    req.status = decision;
    req.approval_stage = decision === 'approved' ? 'principal_approval' : 'rejected';
    req.decision_notes = notes || (decision === 'approved' ? 'Approved for institutional purchase' : 'Purchase request declined');

    return req;
  }

  static async receiveAcquisitionAndGenerateAccessions(requestId, receiveData, actorId = null) {
    const req = mockAcquisitionRequests.find((a) => a.id === requestId);
    if (!req) throw new ApiError(404, 'Acquisition request not found.');

    const qty = Number(receiveData.quantity) || req.quantity;

    // 1. Ensure master book catalogue entry exists or create it
    let book = mockBooks.find((b) => b.title.toLowerCase() === req.title.toLowerCase());
    if (!book) {
      book = await this.createBook(
        {
          title: req.title,
          primary_author: req.author,
          publisher_name: req.publisher || 'Procured Title Publisher',
          subject: req.subject,
          isbn_13: req.isbn || '',
          category_name: req.subject,
          description: req.reason_for_purchase,
        },
        actorId
      );
    }

    // 2. Generate accession numbers and copy records
    const generatedCopies = [];
    for (let i = 1; i <= qty; i++) {
      const accession = `ACC-2026-${String(mockCopies.length + 1).padStart(4, '0')}`;
      const barcode = `BC-${book.isbn_13 || 'NEW'}-${String(mockCopies.length + 1).padStart(3, '0')}`;
      const newCopy = {
        id: `copy-${Date.now()}-${i}`,
        book_id: book.id,
        accession_number: accession,
        barcode,
        library_location_id: receiveData.location_id || 'lib-001',
        shelf_location: receiveData.shelf_location || 'Receiving Section A',
        rack_number: receiveData.rack_number || 'Rack NEW',
        purchase_date: new Date().toISOString().split('T')[0],
        purchase_price: Number(receiveData.unit_cost) || req.estimated_price,
        funding_source: receiveData.funding_source || 'Library Acquisition Grant',
        condition: 'Good Condition',
        status: 'available',
      };
      mockCopies.push(newCopy);
      generatedCopies.push(newCopy);
    }

    req.status = 'received';

    return {
      success: true,
      book,
      copiesCreated: generatedCopies,
      count: generatedCopies.length,
    };
  }

  // ===================================================================
  // 15. PERIODICALS & JOURNALS
  // ===================================================================

  static async getPeriodicals() {
    return mockPeriodicals.map((p) => {
      const issues = mockPeriodicalIssues.filter((i) => i.periodical_id === p.id);
      return {
        ...p,
        issues,
        issuesCount: issues.length,
      };
    });
  }

  static async recordPeriodicalIssue(periodicalId, issueData) {
    const periodical = mockPeriodicals.find((p) => p.id === periodicalId);
    if (!periodical) throw new ApiError(404, 'Periodical subscription not found.');

    const newIssue = {
      id: `per-iss-${Date.now()}`,
      periodical_id: periodical.id,
      periodical_title: periodical.title,
      volume: issueData.volume || 'Current Vol',
      issue_number: issueData.issue_number || `Issue ${mockPeriodicalIssues.length + 1}`,
      publication_date: issueData.publication_date || new Date().toISOString().split('T')[0],
      received_date: new Date().toISOString().split('T')[0],
      rack_location: issueData.rack_location || 'Periodical Display Rack A-01',
      format: issueData.format || 'Physical',
      is_reference_only: true,
    };

    mockPeriodicalIssues.unshift(newIssue);
    return newIssue;
  }

  // ===================================================================
  // 16. DIGITAL RESOURCES & E-LIBRARY
  // ===================================================================

  static async getDigitalResources({ search = '', category = '', accessType = '' } = {}) {
    let list = [...mockDigitalResources];
    if (search) {
      const q = search.toLowerCase();
      list = list.filter((r) => r.title.toLowerCase().includes(q) || r.subject.toLowerCase().includes(q) || r.description.toLowerCase().includes(q));
    }
    if (category) list = list.filter((r) => r.category === category);
    if (accessType) list = list.filter((r) => r.access_type === accessType);
    return list;
  }

  static async logResourceAccess(resourceId, userId = null, accessType = 'view') {
    const res = mockDigitalResources.find((r) => r.id === resourceId);
    if (res) {
      if (accessType === 'download') res.download_count = (res.download_count || 0) + 1;
      else res.view_count = (res.view_count || 0) + 1;
    }
    return { success: true };
  }

  // ===================================================================
  // 17. INVENTORY VERIFICATION & STOCK AUDITING
  // ===================================================================

  static async getInventorySessions() {
    return [...mockInventorySessions];
  }

  static async createInventorySession({ sessionName, locationId = 'lib-001', categoryFilter = null, shelfFilter = '' }, actorId = null) {
    const code = `AUDIT-2026-${Date.now().toString().slice(-4)}`;
    const newSession = {
      id: `inv-${Date.now()}`,
      session_code: code,
      session_name: sessionName || 'Comprehensive Library Stock Audit',
      library_location_id: locationId,
      library_name: 'Central Institutional Library',
      category_filter_name: categoryFilter || 'All Categories',
      shelf_filter: shelfFilter || 'All Stacks',
      status: 'in_progress',
      started_by_name: 'Dr. V. Ramanathan',
      total_expected_count: mockCopies.filter((c) => !c.is_deleted).length,
      scanned_count: 0,
      verified_count: 0,
      missing_count: 0,
      misplaced_count: 0,
      damaged_count: 0,
      discrepancies_count: 0,
      notes: 'Active stock audit session in progress.',
      created_at: new Date().toISOString(),
      completed_at: null,
    };

    mockInventorySessions.unshift(newSession);
    return newSession;
  }

  static async scanBarcodeInSession(sessionId, barcode, scannedLocation = 'Shelf B-03') {
    const session = mockInventorySessions.find((s) => s.id === sessionId);
    if (!session) throw new ApiError(404, 'Audit session not found.');

    const copy = await this.getCopyByBarcodeOrAccession(barcode);

    let status = 'verified';
    if (copy.shelf_location && copy.shelf_location.toLowerCase() !== scannedLocation.toLowerCase()) {
      status = 'misplaced';
    }

    const scanRecord = {
      id: `scan-${Date.now()}`,
      session_id: session.id,
      scanned_barcode: copy.barcode,
      accession_number: copy.accession_number,
      book_title: copy.book.title,
      scanned_location: scannedLocation,
      expected_location: copy.shelf_location,
      verification_status: status,
      scanned_by_name: 'Dr. V. Ramanathan',
      scanned_at: new Date().toISOString(),
    };

    mockInventoryScans.unshift(scanRecord);
    session.scanned_count = (session.scanned_count || 0) + 1;
    if (status === 'verified') session.verified_count = (session.verified_count || 0) + 1;
    if (status === 'misplaced') {
      session.misplaced_count = (session.misplaced_count || 0) + 1;
      session.discrepancies_count = (session.discrepancies_count || 0) + 1;
    }

    return {
      scanRecord,
      sessionSummary: {
        scannedCount: session.scanned_count,
        verifiedCount: session.verified_count,
        misplacedCount: session.misplaced_count,
      },
    };
  }

  static async completeInventorySession(sessionId) {
    const session = mockInventorySessions.find((s) => s.id === sessionId);
    if (!session) throw new ApiError(404, 'Audit session not found.');

    session.status = 'completed';
    session.completed_at = new Date().toISOString();
    session.missing_count = Math.max(0, session.total_expected_count - session.scanned_count);
    session.discrepancies_count = session.misplaced_count + session.missing_count;

    return session;
  }

  // ===================================================================
  // 18. STUDENT & FACULTY PORTAL OVERVIEWS
  // ===================================================================

  static async getStudentLibraryOverview(userId = 'usr-stu-001') {
    let member = mockMemberships.find((m) => m.user_id === userId);
    if (!member) member = mockMemberships[0]; // fallback to default demo student

    const activeLoans = mockLoans.filter((l) => l.membership_id === member.id && ['active', 'overdue'].includes(l.status));
    const reservations = mockReservations.filter((r) => r.membership_id === member.id);
    const fines = mockFines.filter((f) => f.membership_id === member.id);
    const history = mockLoans.filter((l) => l.membership_id === member.id && l.status === 'returned');

    return {
      member,
      activeLoans,
      reservations,
      fines,
      history,
      summary: {
        activeLoansCount: activeLoans.length,
        maxAllowed: member.max_books_allowed || 3,
        reservationsCount: reservations.length,
        unpaidFines: fines.filter((f) => ['unpaid', 'partially_paid'].includes(f.status)).reduce((acc, f) => acc + Number(f.balance_amount), 0),
      },
    };
  }

  static async getFacultyLibraryOverview(userId = 'usr-fac-001') {
    let member = mockMemberships.find((m) => m.user_id === userId);
    if (!member) member = mockMemberships[1]; // fallback to default demo faculty

    const activeLoans = mockLoans.filter((l) => l.membership_id === member.id && ['active', 'overdue'].includes(l.status));
    const suggestions = mockAcquisitionRequests.filter((a) => a.requested_by_name.includes('Dr. G. V. Rao') || a.requested_by_name.includes('Faculty'));
    const digitalResources = mockDigitalResources.slice(0, 4);

    return {
      member,
      activeLoans,
      suggestions,
      digitalResources,
      summary: {
        activeLoansCount: activeLoans.length,
        maxAllowed: member.max_books_allowed || 10,
        suggestionsCount: suggestions.length,
      },
    };
  }
}

export default LibraryService;
