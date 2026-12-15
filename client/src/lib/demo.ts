import type { Role, User } from '@/types';

// These public examples select fictional data. They never issue an API token.
export const DEMO_ACCOUNTS: Record<Role, { email: string; password: string }> = {
  teacher: { email: 'amina.khan@faculty.kinderguide.com', password: 'teacher123' },
  student: { email: 'bilal.ahmed@kinderguide.com', password: 'student123' },
  parent: { email: 'bilal.ahmed@parent.kinderguide.com', password: 'parent123' },
  admin: { email: 'admin@kinderguide.com', password: 'admin123' },
};

const roleKey = 'kg_demo_role';
export function demoRole(): Role | null {
  const value = sessionStorage.getItem(roleKey);
  return value && Object.hasOwn(DEMO_ACCOUNTS, value) ? value as Role : null;
}

export function setDemoRole(role: Role | null) {
  if (role) sessionStorage.setItem(roleKey, role);
  else sessionStorage.removeItem(roleKey);
}

const names = { teacher: 'Amina Khan', student: 'Bilal Ahmed', parent: 'Sara Ahmed', admin: 'Sam Lee' };
const classroom = 'Primary Montessori / Playgroup & Nursery (Ages 3 - 6)';
const iso = (days = 0) => new Date(Date.now() + days * 86400000).toISOString();
const date = (days = 0) => iso(days).slice(0, 10);

function identity(role: Role): User {
  return {
    id: 'sample-' + role, name: names[role], role, email: DEMO_ACCOUNTS[role].email,
    schoolName: 'Demo Montessori', schoolId: 'sample-school', createdAt: date(-90),
  };
}

function sampleData(role: Role) {
  const teacher = {
    ...identity('teacher'), subject: 'Mathematics', employeeId: 'T-01',
    classes: [classroom], phone: '', qualification: 'Montessori', status: 'active',
  };
  const parent = { ...identity('parent'), childrenIds: ['sample-student'], phone: '' };
  const student = identity('student');
  const students = [student.name, 'Mia Ray', 'Noah Shah', 'Ivy Park'].map((name, index) => ({
    ...student, name, class: classroom, section: 'A', ageGroup: '4-5 Years',
    id: index ? 'sample-child-' + index : student.id,
    email: index ? 'child' + index + '@example.com' : student.email,
    rollNo: String(index + 1), enrollmentId: 'KG-10' + index,
    guardianName: index ? 'Sample guardian' : parent.name,
    parentId: index ? 'sample-guardian-' + index : parent.id,
    address: '', phone: '', feeAmount: 5000, feeDue: false,
  })).filter((_, i) => role === 'admin' || role === 'teacher' || i === 0);

  const lesson = {
    teacherId: teacher.id, teacherName: teacher.name, class: classroom,
  };
  return {
    admins: [{ ...identity('admin'), adminCode: 'DEMO' }], teachers: [teacher], parents: [parent], students,
    notifications: [], teacherAttendance: [], leaveRequests: [], lessons: [], tests: [],
    liveClass: { isActive: false, isLive: false, topic: '', subject: '', ...lesson, startedAt: '', participantsCount: 0 },
    attendance: students.flatMap((s, i) => Array.from({ length: 14 }, (_, day) => ({
      id: s.id + '-' + day, date: date(-day), studentId: s.id, markedBy: teacher.id,
      status: day === i + 3 ? 'absent' : 'present',
    }))),
    testResults: ['Mathematics', 'Language Arts', 'Sensorial'].map((subject, i) => ({
      id: 'result-' + i, testId: 'test-' + i, testTitle: subject, subject, studentId: student.id,
      date: date(-i - 2), marksObtained: [9, 8, 10][i], maxMarks: 10, grade: 'A', milestoneStatus: 'Mastered',
    })),
    dailyWork: [{
      ...lesson, teacherSubject: teacher.subject, id: 'sample-work', postedAt: iso(),
      visibleTo: ['students', 'parents'], completedByStudentIds: [],
      content: 'Find five objects at home and arrange them from shortest to tallest.',
    }],
    remarks: [{
      ...lesson, teacherSubject: teacher.subject, id: 'sample-remark', createdAt: iso(),
      studentId: student.id, studentName: student.name, parentId: parent.id, type: 'positive',
      content: 'Bilal arranged the number rods independently and helped a friend count to ten.',
    }],
    schedules: [
      { title: 'Morning circle', category: 'circle_time', startTime: '08:30 AM', endTime: '09:00 AM', description: 'Share a story.' },
      { title: 'Number rods', category: 'math', startTime: '09:00 AM', endTime: '09:45 AM', description: 'Count from one to ten.' },
      { title: 'Explore the garden', category: 'outdoor_play', startTime: '10:00 AM', endTime: '10:30 AM', description: 'Find shapes in nature.' },
    ].map((item, i) => ({ ...item, ...lesson, id: 'sample-schedule-' + i })),
  };
}

// Some portal pages use class and family fields directly from the signed-in user.
export function demoUser(role: Role): User {
  const records = sampleData(role);
  return {
    student: records.students[0], parent: records.parents[0],
    teacher: records.teachers[0], admin: records.admins[0],
  }[role];
}

const questions = [
  { id: 'one', area: 'Mathematics', question: 'Which number comes after four?', options: ['Three', 'Five', 'Six', 'Two'] },
  { id: 'two', area: 'Geometry', question: 'Which shape has three sides?', options: ['Circle', 'Square', 'Triangle', 'Oval'] },
];

export const demoNotice = 'Demo only. Changes are not saved to the school.';

// Only return local sample responses. Unknown operations must never fall through to fetch.
export function demoRequest(role: Role, method: string, path: string, body?: unknown): unknown {
  const route = path.split('?')[0];
  if (role === 'student' && method === 'POST' && route === '/students/learning/submit') {
    const answers = (body as { answers?: number[] })?.answers;
    const correct = [1, 2].filter((answer, i) => answers?.[i] === answer).length;
    return { alreadyCompleted: false, correct, total: 2, perfect: correct === 2,
      xpEarned: 10 * correct, totalXp: 240 + 10 * correct, currentStreak: 5, level: 3, newBadges: [] };
  }
  if (method !== 'GET') throw new Error(demoNotice);
  switch (route) {
    case '/auth/me': return { user: demoUser(role) };
    case '/bootstrap': return sampleData(role);
    case '/admin/feedback':
    case '/teachers/feedback':
    case '/students/feedback/mine': return { feedbacks: [] };
    case '/admin/assignments':
    case '/teachers/assignments':
    case '/students/assignments':
      return { submissions: [], assignments: [{
        id: 'sample-shapes', class: classroom, teacherId: 'sample-teacher', teacherName: names.teacher,
        subject: 'Mathematics', title: 'A shape hunt at home', dueAt: iso(2), createdAt: iso(-1),
        instructions: 'Find a circle, a square and a triangle. Draw each one.', submissions: [],
      }] };
    case '/parents/finance':
    case '/admin/finance/payments': return { payments: [] };
    case '/admin/finance/summary':
      return { months: [], byMethod: [], collectedThisMonth: 0, collectedTotal: 0,
        outstandingCount: 0, outstandingAmount: 0, totalStudents: 4, avgFee: 5000 };
    case '/admin/inventory/items': return { items: [], lowStockCount: 0 };
    case '/admin/inventory/movements': return { movements: [] };
    case '/admin/teacher-reports': return { from: date(-7), to: date(), reports: [] };
    case '/teachers/streaks': return { students: [] };
    case '/teachers/messages/contacts': return { contacts: [] };
    case '/teachers/messages/threads':
    case '/parents/messages/threads': return { threads: [] };
    case '/students/learning/progress':
      return { currentStreak: 4, longestStreak: 6, totalXp: 240, level: 3, perfectCount: 2,
        lastActivityDate: date(-1), todayCompleted: false, badges: [], sessions: [] };
    case '/students/learning/daily':
      return { date: date(), questionSeconds: 30, todayCompleted: false, todayResult: null, questions };
    default:
      if (/^\/(parents|teachers)\/messages\//.test(route)) return { messages: [] };
      throw new Error(demoNotice);
  }
}
