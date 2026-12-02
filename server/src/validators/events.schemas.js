import { z } from 'zod';

const optInt = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().int().nullable().optional());
const optNum = z.preprocess((v) => (v === '' || v === null || v === undefined ? null : Number(v)), z.number().nullable().optional());
const optStr = z.preprocess((v) => (v === undefined || v === null ? null : String(v)), z.string().nullable().optional());

export const eventCategorySchema = z.object({
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(120),
  description: optStr,
  isActive: z.boolean().optional().default(true),
});

export const eventSchema = z.object({
  eventTitle: z.string().trim().min(2).max(300),
  description: z.string().trim().min(2),
  categoryId: optInt,
  eventCategory: optStr,
  eventSubtype: z.enum(['general', 'sports', 'cultural', 'competition', 'workshop', 'seminar', 'guest_lecture', 'industrial_visit', 'tour', 'club']).optional().default('general'),
  academicYearId: optInt,
  departmentId: optInt,
  branchId: optInt,
  sectionId: optInt,
  venueId: optInt,
  venue: optStr,
  coordinatorFacultyId: z.string().uuid().nullable().optional(),
  clubId: z.string().uuid().nullable().optional(),
  startDatetime: z.string().min(8),
  endDatetime: z.string().min(8),
  registrationOpenAt: optStr,
  registrationCloseAt: optStr,
  registrationType: z.enum(['individual', 'team', 'both']).optional().default('individual'),
  maxParticipants: optInt,
  minParticipants: optInt,
  maxTeamSize: optInt,
  participationFee: z.coerce.number().min(0).optional().default(0),
  eligibilityRules: optStr,
  requiresApproval: z.boolean().optional().default(true),
  requiresParentConsent: z.boolean().optional().default(false),
  isPublic: z.boolean().optional().default(true),
  status: z.enum(['draft', 'pending_approval', 'published', 'ongoing', 'completed', 'cancelled', 'archived']).optional().default('draft'),
  bannerUrl: optStr,
  speakerName: optStr,
  speakerProfile: optStr,
  speakerPrivateContact: optStr,
  onlineMeetingLink: optStr,
  visitDestination: optStr,
  visitDepartureTime: optStr,
  visitReturnTime: optStr,
  transportRef: optStr,
  overrideConflict: z.boolean().optional().default(false),
  conflictOverrideReason: optStr,
});

export const eventReviewSchema = z.object({
  decision: z.enum(['SUBMIT', 'APPROVE', 'REJECT', 'CHANGES_REQUESTED', 'PUBLISH', 'CANCEL', 'ARCHIVE', 'COMPLETE']),
  remarks: optStr,
  overrideConflict: z.boolean().optional().default(false),
  conflictOverrideReason: optStr,
});

export const coordinatorAssignSchema = z.object({
  userId: z.string().uuid(),
  responsibility: z.string().trim().min(2).max(80),
});

export const venueSchema = z.object({
  code: z.string().trim().min(2).max(60),
  name: z.string().trim().min(2).max(160),
  venueType: z.enum(['auditorium', 'classroom', 'seminar_hall', 'laboratory', 'sports_ground', 'outdoor', 'meeting_room']).optional().default('auditorium'),
  location: optStr,
  capacity: z.coerce.number().int().min(1).optional().default(100),
  availableEquipment: z.array(z.string()).optional().default([]),
  classroomId: optInt,
  labId: optInt,
});

export const venueBookingSchema = z.object({
  eventId: z.string().uuid(),
  venueId: z.coerce.number().int().positive(),
  startDatetime: z.string().min(8),
  endDatetime: z.string().min(8),
  overrideConflict: z.boolean().optional().default(false),
  conflictOverrideReason: optStr,
  resources: z.array(z.object({ resourceName: z.string().min(1), quantity: z.coerce.number().int().min(1).default(1) })).optional().default([]),
});

export const sessionSchema = z.object({
  sessionOrder: z.coerce.number().int().min(1).optional().default(1),
  sessionTitle: z.string().trim().min(2).max(200),
  description: optStr,
  startDatetime: z.string().min(8),
  endDatetime: z.string().min(8),
  venueLabel: optStr,
  speakerOrLead: optStr,
});

export const taskSchema = z.object({
  taskTitle: z.string().trim().min(2).max(200),
  description: optStr,
  assignedToUserId: z.string().uuid().nullable().optional(),
  dueDate: optStr,
  priority: z.enum(['low', 'normal', 'high', 'urgent']).optional().default('normal'),
});

export const taskStatusSchema = z.object({
  status: z.enum(['not_started', 'in_progress', 'blocked', 'completed', 'cancelled']),
  completionNotes: optStr,
});

export const registerEventSchema = z.object({
  participationMode: z.enum(['individual', 'team']).optional().default('individual'),
  teamId: z.string().uuid().nullable().optional(),
  contactPhone: optStr,
  documentUrl: optStr,
  notes: optStr,
});

export const registrationReviewSchema = z.object({
  status: z.enum(['pending', 'approved', 'waitlisted', 'rejected', 'cancelled', 'confirmed']),
});

export const teamCreateSchema = z.object({
  teamName: z.string().trim().min(2).max(160),
  memberStudentIds: z.array(z.string().uuid()).optional().default([]),
});

export const teamReviewSchema = z.object({
  status: z.enum(['approved', 'rejected', 'cancelled']),
});

export const consentSchema = z.object({
  studentId: z.string().uuid(),
  consentStatus: z.enum(['granted', 'declined']),
  emergencyContact: optStr,
  remarks: optStr,
});

export const tournamentSchema = z.object({
  eventId: z.string().uuid(),
  sportName: z.string().trim().min(2).max(80),
  tournamentFormat: z.enum(['knockout', 'league', 'round_robin', 'friendly']).optional().default('knockout'),
});

export const matchSchema = z.object({
  roundName: z.string().trim().min(2).max(80).optional().default('Round 1'),
  teamAName: z.string().trim().min(1).max(160),
  teamBName: z.string().trim().min(1).max(160),
  teamAId: z.string().uuid().nullable().optional(),
  teamBId: z.string().uuid().nullable().optional(),
  venueLabel: optStr,
  matchDatetime: z.string().min(8),
  officialName: optStr,
});

export const matchScoreSchema = z.object({
  scoreA: z.coerce.number().min(0),
  scoreB: z.coerce.number().min(0),
  winnerName: z.string().trim().min(1).max(160),
  reason: optStr,
  matchStatus: z.enum(['in_progress', 'completed']).optional().default('completed'),
});

export const evaluationCriteriaSchema = z.object({
  criterionName: z.string().trim().min(2).max(160),
  maxScore: z.coerce.number().min(1).max(500).optional().default(25),
});

export const evaluationSubmitSchema = z.object({
  studentId: z.string().uuid().nullable().optional(),
  teamId: z.string().uuid().nullable().optional(),
  totalScore: z.coerce.number().min(0).max(1000),
  remarks: optStr,
});

export const clubSchema = z.object({
  code: z.string().trim().min(2).max(50),
  name: z.string().trim().min(2).max(160),
  description: optStr,
  facultyCoordinatorId: z.string().uuid().nullable().optional(),
  membershipOpen: z.boolean().optional().default(true),
  requiresApproval: z.boolean().optional().default(true),
});

export const clubReviewSchema = z.object({
  status: z.enum(['approved', 'rejected']),
});

export const eventAttendanceSchema = z.object({
  entries: z.array(z.object({
    studentId: z.string().uuid(),
    attendanceStatus: z.enum(['present', 'absent', 'late']),
    checkInMethod: z.enum(['manual', 'qr', 'import']).optional().default('manual'),
    remarks: optStr,
  })).min(1),
});

export const eventResultSchema = z.object({
  studentId: z.string().uuid().nullable().optional(),
  teamId: z.string().uuid().nullable().optional(),
  participantName: z.string().trim().min(1).max(200),
  positionLabel: z.string().trim().min(2).max(80),
  score: optNum,
  status: z.enum(['draft', 'approved', 'published']).optional().default('draft'),
});

export const certificateIssueSchema = z.object({
  studentId: z.string().uuid(),
  awardCategory: z.string().trim().min(2).max(80).optional().default('Participation'),
});

export const galleryMediaSchema = z.object({
  albumTitle: optStr,
  mediaType: z.enum(['photo', 'poster', 'video']).optional().default('photo'),
  fileUrl: z.string().min(1),
  caption: optStr,
  consentVerified: z.boolean().optional().default(true),
  isPublished: z.boolean().optional().default(false),
});

export const budgetProposalSchema = z.object({
  eventId: z.string().uuid(),
  category: z.string().trim().min(2).max(80),
  description: optStr,
  estimatedAmount: z.coerce.number().positive(),
});

export const budgetActionSchema = z.object({
  action: z.enum(['REVIEW', 'APPROVE', 'REJECT', 'LINK_EXPENSE']),
  expenseCategoryId: optInt,
  branchId: optInt,
});

export const sponsorshipSchema = z.object({
  eventId: z.string().uuid(),
  sponsorName: z.string().trim().min(2).max(180),
  sponsorCategory: z.string().trim().min(2).max(80).optional().default('Corporate'),
  contributionType: z.enum(['monetary', 'non_monetary']).optional().default('monetary'),
  amount: z.coerce.number().min(0).optional().default(0),
  recognitionCommitments: optStr,
  confidentialAgreementNotes: optStr,
});

export const eventFeedbackSchema = z.object({
  overallRating: z.coerce.number().int().min(1).max(5),
  organizationRating: z.coerce.number().int().min(1).max(5),
  venueRating: z.coerce.number().int().min(1).max(5),
  contentRating: z.coerce.number().int().min(1).max(5),
  suggestions: optStr,
});

export const eventSettingsSchema = z.object({
  requireEventApproval: z.boolean().optional(),
  requireResultApproval: z.boolean().optional(),
  requireAttendanceForCertificate: z.boolean().optional(),
  allowSingleFeedbackOnly: z.boolean().optional(),
});
