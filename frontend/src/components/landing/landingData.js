export const NAV_LINKS = [
  { id: 'features', label: 'Features' },
  { id: 'roles', label: 'Roles' },
  { id: 'about', label: 'About' },
];

export const CAMPUS_STATS = [
  { value: '2,147', label: 'Students Enrolled' },
  { value: '89', label: 'Faculty Members' },
  { value: '45', label: 'Courses Active' },
];

export const INSTITUTION_STATS = [
  { value: '2,147', label: 'Active Students' },
  { value: '89', label: 'Expert Faculty' },
  { value: '45', label: 'Courses Offered' },
  { value: '98%', label: 'Graduate Rate' },
];

export const FEATURES = [
  {
    title: 'Curriculum & Classes',
    description:
      'Schedule courses, assign classrooms, allocate faculty, and manage enrollments from one place.',
    icon: 'BookOpen',
    accent: 'blue',
  },
  {
    title: 'Automated Attendance',
    description:
      'Daily roll call with one-click status updates for Present, Late, Absent, and Excused records.',
    icon: 'CalendarCheck',
    accent: 'emerald',
  },
  {
    title: 'Dynamic Gradebook',
    description:
      'Record assessments, auto-compute averages, and generate clear student report cards.',
    icon: 'Award',
    accent: 'violet',
  },
];

export const ROLES = [
  {
    title: 'Administrators',
    roleKey: 'admin',
    description:
      'Full control over admissions, faculty records, curriculum scheduling, and campus-wide notices.',
    icon: 'ShieldCheck',
    accent: 'violet',
    demoEmail: 'admin@school.com',
    demoPassword: 'admin123',
    cta: 'Register as Admin',
  },
  {
    title: 'Faculty & Instructors',
    roleKey: 'teacher',
    description:
      'Take attendance, evaluate assignments, post course notices, and monitor class performance.',
    icon: 'GraduationCap',
    accent: 'emerald',
    demoEmail: 'sarah.smith@school.com',
    demoPassword: 'teacher123',
    cta: 'Register as Faculty',
  },
  {
    title: 'Students',
    roleKey: 'student',
    description:
      'Check timetables, view grades with letter rankings, and track real-time attendance logs.',
    icon: 'Users',
    accent: 'blue',
    demoEmail: 'alex.morgan@school.com',
    demoPassword: 'student123',
    cta: 'Register as Student',
  },
];

export const ACCENT_STYLES = {
  blue: {
    icon: 'bg-blue-50 text-blue-600',
    chip: 'bg-blue-100 text-blue-700',
    button: 'text-blue-700 border-blue-200 hover:bg-blue-50',
  },
  emerald: {
    icon: 'bg-emerald-50 text-emerald-600',
    chip: 'bg-emerald-100 text-emerald-700',
    button: 'text-emerald-700 border-emerald-200 hover:bg-emerald-50',
  },
  violet: {
    icon: 'bg-violet-50 text-violet-600',
    chip: 'bg-violet-100 text-violet-700',
    button: 'text-violet-700 border-violet-200 hover:bg-violet-50',
  },
};
