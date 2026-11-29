/**
 * Isolated Demonstration / Sample Datasets for Analytics Preview
 * Stage 02 Part 04
 * 
 * IMPORTANT: This file contains strictly fictional mock demonstration data
 * for the UI preview lab. These are NOT connected to any real database or APIs.
 */

export const mockMonthlyAttendance = [
  { label: 'Jun', value: 92, target: 85 },
  { label: 'Jul', value: 89, target: 85 },
  { label: 'Aug', value: 84, target: 85 },
  { label: 'Sep', value: 91, target: 85 },
  { label: 'Oct', value: 88, target: 85 },
  { label: 'Nov', value: 94, target: 85 },
  { label: 'Dec', value: 87, target: 85 },
  { label: 'Jan', value: 93, target: 85 },
  { label: 'Feb', value: 95, target: 85 },
  { label: 'Mar', value: 96, target: 85 },
];

export const mockFeeCollections = [
  { label: 'Jun', collected: 1450000, pending: 350000 },
  { label: 'Jul', collected: 2100000, pending: 450000 },
  { label: 'Aug', collected: 1850000, pending: 280000 },
  { label: 'Sep', collected: 2400000, pending: 150000 },
  { label: 'Oct', collected: 1950000, pending: 210000 },
  { label: 'Nov', collected: 2800000, pending: 95000 },
  { label: 'Dec', collected: 1600000, pending: 120000 },
  { label: 'Jan', collected: 2350000, pending: 80000 },
];

export const mockBranchDistribution = [
  { label: 'MPC', value: 340, color: '#183B56' },      // Institutional Navy
  { label: 'BiPC', value: 280, color: '#21865B' },     // Forest Green
  { label: 'MEC', value: 160, color: '#C49A45' },      // Academic Gold
  { label: 'CEC', value: 120, color: '#3277A8' },      // Slate Blue
  { label: 'HEC/Arts', value: 85, color: '#8B5CF6' },  // Purple
];

export const mockExamPassRates = [
  { label: 'Unit Test 1', mpc: 91, bipc: 88, mec: 85 },
  { label: 'Quarterly', mpc: 89, bipc: 84, mec: 82 },
  { label: 'Unit Test 2', mpc: 93, bipc: 90, mec: 87 },
  { label: 'Half Yearly', mpc: 88, bipc: 85, mec: 84 },
  { label: 'Pre-Final', mpc: 95, bipc: 92, mec: 89 },
];

export const mockSubjectScores = [
  { label: 'Mathematics', score: 86, maxScore: 100 },
  { label: 'Physics', score: 79, maxScore: 100 },
  { label: 'Chemistry', score: 83, maxScore: 100 },
  { label: 'English', score: 91, maxScore: 100 },
  { label: 'Sanskrit/Tel', score: 94, maxScore: 100 },
];

export const mockAdmissionFunnel = [
  { label: 'Applications Received', count: 1250 },
  { label: 'Documents Verified', count: 1080 },
  { label: 'Interviews / Merit', count: 890 },
  { label: 'Fees Paid & Enrolled', count: 785 },
];

export const mockAcademicRadarMetrics = [
  { subject: 'Attendance', A: 92, B: 85, fullMark: 100 },
  { subject: 'Assignments', A: 88, B: 78, fullMark: 100 },
  { subject: 'Unit Exams', A: 84, B: 90, fullMark: 100 },
  { subject: 'Lab Practicals', A: 95, B: 88, fullMark: 100 },
  { subject: 'Discipline', A: 98, B: 92, fullMark: 100 },
  { subject: 'Extracurricular', A: 76, B: 82, fullMark: 100 },
];

export const mockRecentActivities = [
  {
    id: 1,
    title: 'Pre-Final Examination Schedule Published',
    category: 'Academics',
    time: '15 mins ago',
    actor: 'Examination Cell',
    type: 'published',
  },
  {
    id: 2,
    title: 'Fee Payment Received - Roll #24MPC042',
    category: 'Finance',
    time: '42 mins ago',
    actor: 'Parent Portal (Razorpay)',
    type: 'paid',
  },
  {
    id: 3,
    title: 'BiPC Lab Practical Attendance Logged',
    category: 'Attendance',
    time: '2 hours ago',
    actor: 'Dr. V. Rao (Physics HOD)',
    type: 'present',
  },
  {
    id: 4,
    title: 'Student Leave Application Submitted',
    category: 'Discipline',
    time: '3 hours ago',
    actor: 'K. Sneha (2nd Yr BiPC)',
    type: 'pending',
  },
];

export const mockUpcomingEvents = [
  {
    id: 1,
    title: 'State Level Science Olympiad 2026',
    date: 'Dec 12, 2026',
    venue: 'Main Auditorium',
    time: '10:00 AM',
    badge: 'Inter-College',
  },
  {
    id: 2,
    title: 'Parent-Teacher Council Meeting',
    date: 'Dec 18, 2026',
    venue: 'Seminar Hall B',
    time: '02:30 PM',
    badge: 'Mandatory',
  },
  {
    id: 3,
    title: 'Half-Yearly Theory Exams Commencement',
    date: 'Jan 05, 2027',
    venue: 'All Exam Blocks',
    time: '09:00 AM',
    badge: 'Examination',
  },
];

export const mockUpcomingDeadlines = [
  {
    id: 1,
    title: 'Term 2 Tuition Fee Instalment',
    dueDate: 'Dec 15, 2026',
    remainingDays: 3,
    critical: true,
  },
  {
    id: 2,
    title: 'Physics Lab Records Submission',
    dueDate: 'Dec 20, 2026',
    remainingDays: 8,
    critical: false,
  },
  {
    id: 3,
    title: 'Scholarship Renewal Application',
    dueDate: 'Dec 31, 2026',
    remainingDays: 19,
    critical: false,
  },
];
