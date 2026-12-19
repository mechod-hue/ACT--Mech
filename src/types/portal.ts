export type UserRole =
  | 'HOD'
  | 'DEPT_ADMIN'
  | 'FACULTY'
  | 'CLASS_ADVISOR'
  | 'STUDENT'
  | 'PLACEMENT_COORDINATOR';

export type ModuleId =
  | 'dashboard'
  | 'students'
  | 'batches'
  | 'faculty'
  | 'attendance'
  | 'academics'
  | 'mentoring'
  | 'courses'
  | 'nba'
  | 'placements'
  | 'projects'
  | 'achievements'
  | 'documents'
  | 'reports'
  | 'bulk-import'
  | 'circulars'
  | 'settings';

export interface PortalUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string; // Demo local auth credential
  name: string;
  role: UserRole;
  designation: string;
  avatarUrl?: string;
  linkedFacultyId?: string;
  linkedRegisterNumber?: string;
  active: boolean;
  lastLogin?: string;
}

export interface AcademicYearConfig {
  id: string;
  label: string; // e.g., "2026-2027"
  isCurrent: boolean;
  oddSemesterActive: boolean;
  startDate: string;
  endDate: string;
  createdAt: string;
}

export interface BatchConfig {
  id: string;
  label: string; // e.g., "2023-2027"
  admissionYear: number;
  graduationYear: number;
  regulation: string; // "R2021" | "R2025"
  yearOfStudy: 1 | 2 | 3 | 4;
  currentSemester: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  sections: string[]; // ["A", "B"]
  classAdvisors: Record<string, string>; // section -> facultyId
  status: 'Active' | 'Graduated';
  createdAt: string;
}

export interface FacultyMember {
  id: string;
  employeeCode: string;
  name: string;
  designation: string;
  qualification: string;
  specialization: string;
  email: string;
  mobile: string;
  joiningDate: string;
  experienceYears: number;
  assignedCourses: string[];
  advisorFor?: string; // e.g., "III Year - A"
  mentorCount: number;
  role: UserRole;
  avatarUrl?: string;
  status: 'Active' | 'On Leave';
  createdAt: string;
  updatedAt: string;
}

export interface StudentDocumentMeta {
  id: string;
  registerNumber: string;
  type:
    | 'Photograph'
    | 'Aadhaar (Restricted)'
    | '10th Mark Sheet'
    | '12th Mark Sheet'
    | 'Transfer Certificate'
    | 'Community Certificate'
    | 'Bonafide Certificate'
    | 'Internship Certificate'
    | 'Placement Offer Letter'
    | 'Course Completion Certificate'
    | 'Achievement Certificate';
  fileName: string;
  fileSizeKB: number;
  uploadedAt: string;
  uploadedBy: string;
  restricted: boolean;
  verified: boolean;
  referenceNote?: string;
}

export interface StudentRecord {
  // Primary Key
  registerNumber: string;
  admissionNumber: string;
  name: string;
  photoUrl?: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup?: string;
  mobile: string;
  email: string;
  address: string;
  parentName: string;
  parentMobile: string;

  // Academic Information
  academicYearOfAdmission: string;
  batchId: string;
  regulation: string;
  degreeProgramme: string;
  department: string;
  yearOfStudy: 1 | 2 | 3 | 4;
  semester: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  section: string;
  classAdvisorId: string;
  mentorId: string;
  admissionCategory: 'Counselling (GQ)' | 'Management Quota' | 'Lateral Entry' | 'Sports Quota';
  tenthPercent: number;
  twelfthPercent: number;
  diplomaDetails?: string;

  // Additional Information
  scholarshipDetails?: string;
  firstGraduate: boolean;
  residence: 'Hostel' | 'Day Scholar';
  transportDetails?: string;
  extracurricular: string[];
  technicalSkills: string[];
  certifications: string[];
  achievementsSummary?: string;
  remarks?: string;

  // Meta
  isDemoData: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CourseMaterial {
  id: string;
  title: string;
  type: 'Syllabus' | 'Lecture Notes (PDF)' | 'PPT Deck' | 'Assignment' | 'Question Bank' | 'Recorded Lecture';
  unit: string;
  fileName: string;
  uploadedBy: string;
  uploadedAt: string;
  urlOrRef: string;
}

export interface CourseOutcome {
  code: string; // CO1..CO5
  description: string;
  bloomLevel: 'Remember' | 'Understand' | 'Apply' | 'Analyze' | 'Evaluate' | 'Create';
}

export interface CourseSubject {
  code: string; // ME3391
  title: string;
  category: 'PCC' | 'PEC' | 'ESC' | 'BSC' | 'HSMC' | 'OEC' | 'EEC';
  credits: number;
  semester: number;
  regulation: string;
  facultyId: string;
  sections: string[];
  courseOutcomes: CourseOutcome[];
  posMapped: string[]; // PO1..PO12
  psosMapped: string[]; // PSO1..PSO3
  syllabusSummary: string;
  materials: CourseMaterial[];
}

export type AttendanceStatus = 'P' | 'A' | 'OD';

export interface AttendanceAuditEntry {
  modifiedBy: string;
  modifiedAt: string;
  note: string;
}

export interface AttendanceSession {
  id: string;
  date: string; // YYYY-MM-DD
  courseCode: string;
  batchId: string;
  section: string;
  semester: number;
  period: number; // 1..7
  facultyId: string;
  records: Record<string, AttendanceStatus>; // registerNumber -> P/A/OD
  auditTrail: AttendanceAuditEntry[];
  createdAt: string;
}

export interface AcademicMarkRecord {
  id: string;
  registerNumber: string;
  courseCode: string;
  semester: number;
  academicYear: string;
  iat1: number; // out of 50
  iat2: number; // out of 50
  iat3?: number; // out of 50
  model: number; // out of 100
  assignment: number; // out of 20
  quiz: number; // out of 20
  lab?: number; // out of 100
  universityGrade: 'O' | 'A+' | 'A' | 'B+' | 'B' | 'C' | 'U' | 'Pending';
  universityResult: 'Pass' | 'Arrear' | 'Pending';
  updatedAt: string;
}

export interface MentoringRecord {
  id: string;
  registerNumber: string;
  mentorId: string;
  date: string;
  meetingMonth: string; // e.g., "2026-10"
  academicDifficulties: string;
  attendanceIssues: string;
  personalObservations: string;
  parentCommunication: string;
  remedialCoaching: string;
  followUpAction: string;
  mentorRemarks: string;
  confidential: boolean;
  createdAt: string;
}

export interface NBACourseAttainment {
  courseCode: string;
  academicYear: string;
  semester: number;
  targetPercent: number;
  // Direct attainment (0-3 scale) per CO1..CO5
  directCO: number[];
  // Indirect attainment from course exit survey (0-3 scale) per CO1..CO5
  indirectCO: number[];
  // CO-PO Mapping matrix: 5 CO rows x 12 PO cols (0, 1, 2, 3)
  coPoMatrix: number[][];
  // CO-PSO Mapping matrix: 5 CO rows x 3 PSO cols (0, 1, 2, 3)
  coPsoMatrix: number[][];
  exitSurveyResponses: number;
  studentFeedbackScore: number; // out of 5
  graduateExitRating: number; // out of 5
  updatedAt: string;
}

export interface PlacementRecord {
  id: string;
  registerNumber: string;
  type: 'Placement' | 'Higher Education' | 'Competitive Exam' | 'Entrepreneurship';
  companyName: string;
  driveDate: string;
  jobRole: string;
  packageLpa: number;
  selectionStatus: 'Selected' | 'Shortlisted' | 'In Process' | 'Not Placed' | 'Higher Studies' | 'Venture Active';
  offerLetterRef?: string;
  remarks?: string;
}

export interface InternshipRecord {
  id: string;
  registerNumber: string;
  companyName: string;
  domain: string;
  kind: 'Internship' | 'Industrial Training' | 'In-Plant Training';
  durationWeeks: number;
  startDate: string;
  endDate: string;
  stipend?: string;
  certificateRef?: string;
  status: 'Completed' | 'Ongoing' | 'Planned';
}

export interface ProjectRecord {
  id: string;
  title: string;
  category: 'Thermal & Energy' | 'Design & FEA' | 'Manufacturing & CNC' | 'Robotics & Mechatronics' | 'EV & Automotive' | 'Materials & Composites';
  batchId: string;
  guideId: string;
  teamMembers: string[]; // registerNumbers
  abstract: string;
  review1Score: number; // /20
  review2Score: number; // /25
  review3Score: number; // /25
  finalEvalScore: number; // /30
  publications: string;
  patents: string;
  conferenceParticipation: string;
  hackathonParticipation: string;
  status: 'Proposal' | 'In Progress' | 'Completed' | 'Published';
  updatedAt: string;
}

export interface AchievementRecord {
  id: string;
  registerNumber: string;
  category:
    | 'Technical Symposium'
    | 'Workshop'
    | 'Seminar / FDP / Conference'
    | 'Sports'
    | 'Cultural'
    | 'Professional Society'
    | 'Industrial Visit'
    | 'Value-Added Course'
    | 'Online Certification'
    | 'Award / Recognition';
  title: string;
  organizer: string;
  date: string;
  level: 'College' | 'State' | 'National' | 'International';
  outcome: string; // e.g. "First Prize", "Completed", "Member"
  certificateRef?: string;
}

export interface CircularNotice {
  id: string;
  title: string;
  type: 'Circular' | 'Announcement' | 'Academic Calendar' | 'Faculty Comm';
  date: string;
  audience: UserRole[] | 'ALL';
  priority: 'Normal' | 'Important' | 'Urgent';
  content: string;
  issuedBy: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  userName: string;
  userRole: UserRole;
  module: string;
  action: string;
  details: string;
}

export interface GlobalFilters {
  academicYear: string; // 'ALL' or id/label
  regulation: string; // 'ALL' or 'R2021' | 'R2025'
  yearOfStudy: string; // 'ALL' | '1' | '2' | '3' | '4'
  semester: string; // 'ALL' | '1'..'8'
  section: string; // 'ALL' | 'A' | 'B'...
}

export interface PortalDatabase {
  meta: {
    version: string;
    datasetLabel: 'DEMO DATA' | 'INSTITUTIONAL';
    lastUpdated: string;
  };
  users: PortalUser[];
  academicYears: AcademicYearConfig[];
  batches: BatchConfig[];
  faculty: FacultyMember[];
  students: StudentRecord[];
  courses: CourseSubject[];
  attendanceSessions: AttendanceSession[];
  marks: AcademicMarkRecord[];
  mentoring: MentoringRecord[];
  nbaAttainment: NBACourseAttainment[];
  placements: PlacementRecord[];
  internships: InternshipRecord[];
  projects: ProjectRecord[];
  achievements: AchievementRecord[];
  documents: StudentDocumentMeta[];
  circulars: CircularNotice[];
  auditLogs: AuditLogEntry[];
}
