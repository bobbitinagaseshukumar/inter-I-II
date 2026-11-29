/**
 * Automated Verification Test Suite — Module 12
 * Complete College Library Management System, Catalogue, Issue/Return,
 * Digital Library & Student/Faculty Library Services
 */

import { LibraryService } from '../server/src/services/library.service.js';

let passedTests = 0;
let failedTests = 0;

function assert(condition, testName, details = '') {
  if (condition) {
    console.log(`  ✓ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ✗ FAIL: ${testName} - ${details}`);
    failedTests++;
  }
}

async function runTests() {
  console.log('\n================================================================================');
  console.log('  College Library Management System Test Suite — Module 12');
  console.log('================================================================================\n');

  let testBook = null;
  let testCopy = null;
  let testMember = null;
  let testLoan = null;
  let testReservation = null;

  // --- Group 1: Library Locations & Academic Collections ---
  console.log('[Test Group 1] Library Locations & Multi-Collection Management');
  try {
    const locations = await LibraryService.getLibraries();
    assert(Array.isArray(locations) && locations.length >= 4, 'Fetch library locations (Found: ' + locations.length + ')');
    assert(locations.some((l) => l.code === 'LIB-MAIN'), 'Main institutional library is configured');
    assert(locations.some((l) => l.code === 'LIB-DIGI'), 'Digital e-learning center is configured');

    const newLoc = await LibraryService.createLibrary({
      code: 'LIB-COMP',
      name: 'Commerce & Economics Reading Room',
      location_type: 'reading_room',
      building: 'Commerce Block',
      floor: '2nd Floor',
      room_number: 'Room 202',
    });
    assert(newLoc && newLoc.code === 'LIB-COMP', 'Configure a new library collection location');

    // Reject duplicate library code
    try {
      await LibraryService.createLibrary({ code: 'LIB-COMP', name: 'Duplicate' });
      assert(false, 'Duplicate library code rejected');
    } catch (err) {
      assert(err.statusCode === 400, 'Duplicate library code safely rejected with 400');
    }
  } catch (err) {
    console.error('Group 1 error:', err);
    failedTests++;
  }

  // --- Group 2: Categories, Authors & Publishers ---
  console.log('\n[Test Group 2] Categories, Authors & Publishers Master');
  try {
    const categories = await LibraryService.getCategories();
    assert(Array.isArray(categories) && categories.length >= 10, 'Retrieve academic categories');
    assert(categories.some((c) => c.name === 'Physics'), 'Found Physics category');

    const authors = await LibraryService.getAuthors();
    assert(Array.isArray(authors) && authors.length > 0, 'Retrieve author directory');

    const publishers = await LibraryService.getPublishers();
    assert(Array.isArray(publishers) && publishers.length > 0, 'Retrieve publisher directory');
  } catch (err) {
    console.error('Group 2 error:', err);
    failedTests++;
  }

  // --- Group 3: Book Catalogue, ISBN Validation & Title Archival ---
  console.log('\n[Test Group 3] Book Catalogue Master & Accession Rules');
  try {
    testBook = await LibraryService.createBook({
      title: 'Elementary Vector Calculus & Analytical Geometry',
      subtitle: 'Junior Intermediate Foundations',
      isbn_13: '978-93-89999-01-2',
      primary_author: 'Prof. K. Venkatesh',
      publisher_name: 'Telugu Akademi',
      subject: 'Mathematics',
      category_name: 'Mathematics',
      initial_copies_count: 3,
      purchase_price: 320.0,
    });
    assert(testBook && testBook.id, 'Create a new book title in catalogue');
    assert(testBook.copies_count === 3, 'Generate initial physical copy records (Count: 3)');
    assert(testBook.available_copies === 3, 'All initial copies marked available');

    // Duplicate ISBN rejection
    try {
      await LibraryService.createBook({
        title: 'Duplicate Title',
        primary_author: 'Someone',
        isbn_13: '978-93-89999-01-2',
      });
      assert(false, 'Duplicate ISBN rejected');
    } catch (err) {
      assert(err.statusCode === 400, 'Duplicate ISBN correctly rejected with 400');
    }

    // Preservation rule: archive instead of permanent deletion
    const archived = await LibraryService.archiveBook(testBook.id, 'Routine curriculum rollover');
    assert(archived.is_archived === true, 'Book title safely soft-archived');
    assert(archived.archived_reason === 'Routine curriculum rollover', 'Archived reason preserved');
    testBook.is_archived = false; // restore for following tests
  } catch (err) {
    console.error('Group 3 error:', err);
    failedTests++;
  }

  // --- Group 4: Physical Copies & Barcode Identification ---
  console.log('\n[Test Group 4] Physical Book Copies, Barcode/QR & Accession Numbers');
  try {
    const copy = await LibraryService.getCopyByBarcodeOrAccession('BC-9788177091878-002');
    assert(copy && copy.accession_number === 'ACC-2026-0002', 'Resolve physical copy by Barcode');
    assert(copy.book && copy.book.title.includes('Concepts of Physics'), 'Copy resolves parent book master');

    const copyByAcc = await LibraryService.getCopyByBarcodeOrAccession('ACC-2026-0002');
    assert(copyByAcc && copyByAcc.barcode === 'BC-9788177091878-002', 'Resolve physical copy by Accession #');

    // Add individual copy with unique accession
    const added = await LibraryService.addCopy({
      book_id: 'book-001',
      shelf_location: 'Shelf B-03',
      rack_number: 'Rack 12',
      purchase_price: 450.0,
    });
    assert(added && added.accession_number.startsWith('ACC-2026-'), 'Auto-generated unique accession number');
    assert(added.status === 'available', 'New physical copy default status is available');
    testCopy = added;
  } catch (err) {
    console.error('Group 4 error:', err);
    failedTests++;
  }

  // --- Group 5: Library Membership & Eligibility ---
  console.log('\n[Test Group 5] Library Membership Integration & Eligibility');
  try {
    const members = await LibraryService.getMembers({});
    assert(Array.isArray(members.members) && members.members.length >= 4, 'Fetch library members directory');

    const studentMember = await LibraryService.getMemberById('mem-001');
    assert(studentMember.member_category === 'student', 'Verified student member profile');
    assert(studentMember.status === 'active', 'Student membership is active');

    // Suspended member cannot borrow
    const suspendedMember = await LibraryService.getMemberById('mem-004');
    assert(suspendedMember.status === 'suspended', 'Identified suspended membership status');

    // Create new faculty membership
    const newFaculty = await LibraryService.createMembership({
      user_id: 'usr-fac-999',
      member_name: 'Dr. C. V. Raman, Visiting Professor',
      member_category: 'faculty',
      branch_name: 'Department of Physics',
    });
    assert(newFaculty && newFaculty.max_books_allowed === 10, 'Faculty member assigned higher book quota (10 books)');
    testMember = newFaculty;
  } catch (err) {
    console.error('Group 5 error:', err);
    failedTests++;
  }

  // --- Group 6: Circulation Policies ---
  console.log('\n[Test Group 6] Configurable Circulation Borrowing Policies');
  try {
    const policies = await LibraryService.getCirculationPolicies();
    assert(Array.isArray(policies) && policies.length >= 3, 'Fetch circulation policies (Found: ' + policies.length + ')');

    const stuPolicy = await LibraryService.resolvePolicyForMember('student');
    assert(stuPolicy.loan_duration_days === 14, 'Student policy loan duration is 14 days');
    assert(stuPolicy.max_books_allowed === 3, 'Student policy loan cap is 3 books');

    const facPolicy = await LibraryService.resolvePolicyForMember('faculty');
    assert(facPolicy.loan_duration_days === 30, 'Faculty policy loan duration is 30 days');
    assert(facPolicy.fine_amount_per_day === 0, 'Faculty policy has zero daily fine assessment');
  } catch (err) {
    console.error('Group 6 error:', err);
    failedTests++;
  }

  // --- Group 7: Book Issue Transaction Workflow ---
  console.log('\n[Test Group 7] Book Issue Workflow, Double-Issue Prevention & Receipts');
  try {
    // 1. Valid issue to testMember
    const issueRes = await LibraryService.issueBook({
      memberId: testMember.id,
      copyIdentifier: testCopy.accession_number,
      notes: 'Semester reference checkout',
    });
    assert(issueRes && issueRes.loan, 'Book successfully issued to eligible member');
    assert(issueRes.loan.status === 'active', 'Loan record created with active status');
    assert(issueRes.receipt && issueRes.receipt.transactionId, 'Generated printable issue receipt');
    assert(issueRes.loan.policy_snapshot.loan_duration_days === 30, 'Policy snapshot stored with loan');
    testLoan = issueRes.loan;

    // 2. Prevent issuing the same copy twice
    try {
      await LibraryService.issueBook({
        memberId: 'mem-001',
        copyIdentifier: testCopy.accession_number,
      });
      assert(false, 'Double issue of same copy prevented');
    } catch (err) {
      assert(err.statusCode === 400, 'Prevented double-issue of already issued copy (400 Bad Request)');
    }

    // 3. Prevent issuing to suspended member
    try {
      await LibraryService.issueBook({
        memberId: 'mem-004',
        copyIdentifier: 'ACC-2026-0003',
      });
      assert(false, 'Suspended member loan blocked');
    } catch (err) {
      assert(err.statusCode === 400, 'Suspended member loan blocked with 400 Bad Request');
    }

    // 4. Prevent borrowing reference-only books
    try {
      await LibraryService.issueBook({
        memberId: 'mem-001', // student
        copyIdentifier: 'ACC-2026-REF-01',
      });
      assert(false, 'Reference-only loan blocked for students');
    } catch (err) {
      assert(err.statusCode === 400, 'Reference-only circulation blocked for students');
    }
  } catch (err) {
    console.error('Group 7 error:', err);
    failedTests++;
  }

  // --- Group 8: Book Return, Condition Inspection & Overdue Calculation ---
  console.log('\n[Test Group 8] Book Return Workflow, Condition Inspection & Fines');
  try {
    // Return testCopy on time in Good Condition
    const returnRes = await LibraryService.returnBook({
      copyIdentifier: testCopy.accession_number,
      returnCondition: 'Good Condition',
      notes: 'Inspected and verified complete',
    });
    assert(returnRes.success === true, 'Book return processed cleanly');
    assert(returnRes.loan.status === 'returned', 'Loan status marked returned');
    assert(returnRes.overdueDays === 0, 'On-time return has zero overdue days');
    assert(returnRes.fineCalculated === 0, 'On-time return has zero fine');
    assert(returnRes.copyStatus === 'available', 'Good condition copy returned to available status');

    // Return with damage must route to under_maintenance (not auto-available)
    const issueAgain = await LibraryService.issueBook({
      memberId: testMember.id,
      copyIdentifier: testCopy.accession_number,
    });
    const damagedReturn = await LibraryService.returnBook({
      copyIdentifier: testCopy.accession_number,
      returnCondition: 'Major Damage',
      notes: 'Water spilled over chapters 1-4',
    });
    assert(damagedReturn.copyStatus === 'under_maintenance', 'Damaged return routes to under_maintenance status');
    assert(damagedReturn.loan.return_condition === 'Major Damage', 'Return condition preserved in loan audit');
  } catch (err) {
    console.error('Group 8 error:', err);
    failedTests++;
  }

  // --- Group 9: Book Renewal Workflow ---
  console.log('\n[Test Group 9] Book Renewal Workflow & Validation');
  try {
    const loan = await LibraryService.issueBook({
      memberId: 'mem-001',
      copyIdentifier: 'ACC-2026-0003',
    });
    const renewal = await LibraryService.renewBook({
      loanId: loan.loan.id,
      reason: 'Need extra days for assignment revision',
    });
    assert(renewal && renewal.renewalCount === 1, 'First renewal approved successfully');
    assert(renewal.remainingRenewals === 1, 'Remaining renewal quota decremented');
    assert(new Date(renewal.newDueDate) > new Date(renewal.previousDueDate), 'Due date extended by renewal policy duration');

    // Second renewal
    const secondRen = await LibraryService.renewBook({ loanId: loan.loan.id });
    assert(secondRen.renewalCount === 2, 'Second renewal approved');

    // Third renewal must be rejected by policy
    try {
      await LibraryService.renewBook({ loanId: loan.loan.id });
      assert(false, 'Exceeded renewals rejected');
    } catch (err) {
      assert(err.statusCode === 400, 'Renewal limit enforcement rejects 3rd renewal');
    }

    // Clean up loan
    await LibraryService.returnBook({ copyIdentifier: 'ACC-2026-0003' });
  } catch (err) {
    console.error('Group 9 error:', err);
    failedTests++;
  }

  // --- Group 10: Reservations & Waitlist Management ---
  console.log('\n[Test Group 10] Book Reservations & Waitlist Priority Ordering');
  try {
    testReservation = await LibraryService.createReservation({
      bookId: 'book-001',
      memberId: 'mem-001',
    });
    assert(testReservation && testReservation.id, 'Create book reservation request');
    assert(testReservation.queue_position >= 1, `Assigned queue position #${testReservation.queue_position}`);

    // Prevent duplicate active reservation
    try {
      await LibraryService.createReservation({
        bookId: 'book-001',
        memberId: 'mem-001',
      });
      assert(false, 'Duplicate reservation rejected');
    } catch (err) {
      assert(err.statusCode === 400, 'Duplicate active reservation correctly rejected');
    }

    // Cancel reservation
    const cancelled = await LibraryService.cancelReservation(testReservation.id, 'Found alternate copy');
    assert(cancelled.status === 'cancelled', 'Reservation successfully cancelled');
  } catch (err) {
    console.error('Group 10 error:', err);
    failedTests++;
  }

  // --- Group 11: Fine Management, Payments & Waivers ---
  console.log('\n[Test Group 11] Fine Assessment, Payment Recording & Waiver Approvals');
  try {
    const fines = await LibraryService.getFines({ status: 'unpaid' });
    assert(Array.isArray(fines) && fines.length > 0, 'Retrieve active unpaid fines');

    // Record partial fine payment
    const paymentRes = await LibraryService.recordFinePayment({
      fineId: 'fine-001',
      amountPaid: 10.0,
      paymentMethod: 'cash',
      notes: 'Counter offline payment',
    });
    assert(paymentRes.payment.amount_paid === 10.0, 'Fine payment recorded (₹10.00)');
    assert(paymentRes.fine.balance_amount === 8.0, 'Remaining balance updated (₹8.00)');
    assert(paymentRes.receipt.receiptNumber.startsWith('FPR-2026-'), 'Generated official fine payment receipt');

    // Fine waiver request
    const waiver = await LibraryService.requestFineWaiver({
      fineId: 'fine-001',
      waiveAmount: 8.0,
      reason: 'Medical exemption approval submitted',
    });
    assert(waiver && waiver.status === 'pending', 'Submitted fine waiver request');

    // Principal waiver decision
    const decision = await LibraryService.decideFineWaiver({
      requestId: waiver.id,
      decision: 'approved',
      reviewNotes: 'Authorized by Principal office',
    });
    assert(decision.status === 'approved', 'Principal approved fine waiver');
    const updatedFine = await LibraryService.getFines({ search: 'Priyanka Reddy' });
    assert(updatedFine[0].balance_amount === 0, 'Fine balance cleared to ₹0 after waiver approval');
  } catch (err) {
    console.error('Group 11 error:', err);
    failedTests++;
  }

  // --- Group 12: Lost & Damaged Incidents ---
  console.log('\n[Test Group 12] Lost, Damaged & Missing Resource Incident Management');
  try {
    const incident = await LibraryService.reportIncident({
      copy_identifier: 'ACC-2026-0004',
      incident_category: 'Binding damaged',
      description: 'Spine binding broken during student handling',
      assessed_cost: 80.0,
    });
    assert(incident && incident.incident_number.startsWith('INC-2026-'), 'Logged resource incident report');
    assert(incident.status === 'under_investigation', 'Incident placed under formal investigation');

    const incidentsList = await LibraryService.getIncidents();
    assert(incidentsList.length >= 2, 'Incidents directory contains active reports');
  } catch (err) {
    console.error('Group 12 error:', err);
    failedTests++;
  }

  // --- Group 13: Acquisitions, Approvals & Accession Generation ---
  console.log('\n[Test Group 13] Acquisition Requests & Purchase Receiving');
  try {
    const newReq = await LibraryService.createAcquisitionRequest({
      title: 'Advanced Solid State Physics for Intermediate Olympiad',
      author: 'Neil W. Ashcroft',
      reason_for_purchase: 'Faculty preparatory recommendation for physics Olympiad batch',
      quantity: 4,
      estimated_price: 850.0,
      department_name: 'Department of Physics',
    });
    assert(newReq && newReq.request_number.startsWith('ACQ-2026-'), 'Submitted new book acquisition request');
    assert(newReq.status === 'submitted', 'Acquisition initial status is submitted');

    // Approval
    const approved = await LibraryService.reviewAcquisitionRequest(newReq.id, {
      decision: 'approved',
      notes: 'Sanctioned under Olympiad Fund',
    });
    assert(approved.status === 'approved', 'Acquisition request approved');

    // Receive and auto-generate physical copies
    const received = await LibraryService.receiveAcquisitionAndGenerateAccessions(newReq.id, {
      quantity: 4,
      unit_cost: 800.0,
      shelf_location: 'Shelf B-04',
      rack_number: 'Rack 14',
    });
    assert(received.success === true, 'Acquisition goods receipt completed');
    assert(received.count === 4, 'Auto-generated 4 individual physical copy records');
    assert(received.copiesCreated[0].accession_number.startsWith('ACC-2026-'), 'Generated unique accession numbers');
  } catch (err) {
    console.error('Group 13 error:', err);
    failedTests++;
  }

  // --- Group 14: Periodicals, Journals & Issues ---
  console.log('\n[Test Group 14] Periodicals, Academic Journals & Magazines');
  try {
    const periodicals = await LibraryService.getPeriodicals();
    assert(Array.isArray(periodicals) && periodicals.length >= 3, 'Fetch periodical subscriptions');
    assert(periodicals.some((p) => p.title.includes('Current Science')), 'Found Current Science journal');

    const issue = await LibraryService.recordPeriodicalIssue('per-001', {
      volume: 'Vol. 130',
      issue_number: 'Issue 12',
      publication_date: '2026-06-25',
    });
    assert(issue && issue.issue_number === 'Issue 12', 'Logged received journal issue');
  } catch (err) {
    console.error('Group 14 error:', err);
    failedTests++;
  }

  // --- Group 15: Digital Resources & Access Logging ---
  console.log('\n[Test Group 15] Digital Library, E-Books & Access Logs');
  try {
    const digital = await LibraryService.getDigitalResources({});
    assert(Array.isArray(digital) && digital.length >= 4, 'Fetch digital resources repository');
    assert(digital.some((d) => d.category === 'PDF Reference'), 'Found Board Model Papers PDF');

    const logRes = await LibraryService.logResourceAccess('dig-001', 'usr-stu-001', 'download');
    assert(logRes.success === true, 'Audit logged digital resource download');
  } catch (err) {
    console.error('Group 15 error:', err);
    failedTests++;
  }

  // --- Group 16: Inventory Audits & Discrepancies ---
  console.log('\n[Test Group 16] Inventory Verification & Stock Auditing');
  try {
    const auditSession = await LibraryService.createInventorySession({
      sessionName: 'Mid-Year Stacks B Verification',
      locationId: 'lib-001',
      shelfFilter: 'Shelf B-03',
    });
    assert(auditSession && auditSession.session_code.startsWith('AUDIT-2026-'), 'Initialized stock audit session');

    const scan = await LibraryService.scanBarcodeInSession(auditSession.id, 'BC-9788177091878-002', 'Shelf B-03');
    assert(scan.scanRecord.verification_status === 'verified', 'Barcode scan verified at correct shelf location');

    const completed = await LibraryService.completeInventorySession(auditSession.id);
    assert(completed.status === 'completed', 'Audit session completed and reconciled');
  } catch (err) {
    console.error('Group 16 error:', err);
    failedTests++;
  }

  // --- Group 17: Dashboard KPI Analytics & Self-Service Views ---
  console.log('\n[Test Group 17] Library Dashboard Analytics & Portal Overviews');
  try {
    const metrics = await LibraryService.getDashboardMetrics();
    assert(metrics.totalTitles >= 6, `Total book titles count: ${metrics.totalTitles}`);
    assert(metrics.totalCopies >= 15, `Total physical copies count: ${metrics.totalCopies}`);
    assert(metrics.availableCopies > 0, `Available copies count: ${metrics.availableCopies}`);
    assert(metrics.activeMembers >= 4, `Active members count: ${metrics.activeMembers}`);

    const stuView = await LibraryService.getStudentLibraryOverview('usr-stu-001');
    assert(stuView.member.member_name === 'Rahul Sharma', 'Student portal overview returned linked member profile');
    assert(stuView.summary.maxAllowed === 3, 'Student view displays correct 3-book loan quota');

    const facView = await LibraryService.getFacultyLibraryOverview('usr-fac-001');
    assert(facView.member.member_name === 'Dr. G. V. Rao', 'Faculty portal overview returned faculty member');
    assert(facView.summary.maxAllowed === 10, 'Faculty view displays 10-book loan quota');
  } catch (err) {
    console.error('Group 17 error:', err);
    failedTests++;
  }

  console.log('\n================================================================================');
  console.log(`  Tests Passed: ${passedTests} | Tests Failed: ${failedTests}`);
  console.log('================================================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error('Unexpected test runner failure:', err);
  process.exit(1);
});
