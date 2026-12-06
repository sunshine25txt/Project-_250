import React, { lazy, Suspense, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';

const Accounts = lazy(() => import('./pages/Accounts').then(({ Accounts }) => ({ default: Accounts })));
const Admissions = lazy(() => import('./pages/Admissions').then(({ Admissions }) => ({ default: Admissions })));
const Announcements = lazy(() => import('./pages/Announcements').then(({ Announcements }) => ({ default: Announcements })));
const Attendance = lazy(() => import('./pages/Attendance').then(({ Attendance }) => ({ default: Attendance })));
const Classes = lazy(() => import('./pages/Classes').then(({ Classes }) => ({ default: Classes })));
const Curriculum = lazy(() => import('./pages/Curriculum').then(({ Curriculum }) => ({ default: Curriculum })));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const Fees = lazy(() => import('./pages/Fees').then(({ Fees }) => ({ default: Fees })));
const Grades = lazy(() => import('./pages/Grades').then(({ Grades }) => ({ default: Grades })));
const Profile = lazy(() => import('./pages/Profile').then(({ Profile }) => ({ default: Profile })));
const SchoolReports = lazy(() => import('./pages/SchoolReports').then(({ SchoolReports }) => ({ default: SchoolReports })));
const Students = lazy(() => import('./pages/Students').then(({ Students }) => ({ default: Students })));
const Teachers = lazy(() => import('./pages/Teachers').then(({ Teachers }) => ({ default: Teachers })));
const Timetable = lazy(() => import('./pages/Timetable').then(({ Timetable }) => ({ default: Timetable })));
const Corrections = lazy(() => import('./pages/AttendanceWorkflows').then(({ Corrections }) => ({ default: Corrections })));
const LeaveManagement = lazy(() => import('./pages/AttendanceWorkflows').then(({ LeaveManagement }) => ({ default: LeaveManagement })));
const TeacherAttendance = lazy(() => import('./pages/AttendanceWorkflows').then(({ TeacherAttendance }) => ({ default: TeacherAttendance })));

const commonTabs = ['dashboard', 'attendance', 'classes', 'timetable', 'grades', 'examinations', 'leave-management', 'announcements', 'settings'];
const allowedTabs = {
  admin: [...commonTabs, 'accounts', 'admissions', 'students', 'student-details', 'teachers', 'attendance-summary', 'attendance-reports',
    'teacher-attendance', 'corrections', 'curriculum', 'fees', 'reports'],
  teacher: [...commonTabs, 'students', 'student-details', 'attendance-summary', 'teacher-attendance', 'corrections'],
  student: [...commonTabs, 'curriculum', 'fees'],
};

function Workspace({ user }) {
  const [route, setRoute] = useState({ tab: 'dashboard', selection: null });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const roleTabs = allowedTabs[user.role] || ['settings'];
  const activeTab = roleTabs.includes(route.tab) ? route.tab : roleTabs[0];

  function navigate(tab, selection = null) {
    if (roleTabs.includes(tab)) setRoute({ tab, selection });
    setSidebarOpen(false);
  }

  function content() {
    switch (activeTab) {
      case 'dashboard': return <Dashboard onNavigate={navigate} />;
      case 'admissions': return <Admissions />;
      case 'announcements': return <Announcements selection={route.selection} />;
      case 'students':
      case 'student-details': return <Students selection={route.selection} />;
      case 'teachers': return <Teachers selection={route.selection} />;
      case 'attendance': return <Attendance />;
      case 'teacher-attendance': return <TeacherAttendance />;
      case 'attendance-summary': return <SchoolReports key="summary" mode="summary" />;
      case 'attendance-reports': return <SchoolReports key="attendance" mode="attendance" />;
      case 'leave-management': return <LeaveManagement />;
      case 'corrections': return <Corrections />;
      case 'examinations':
      case 'grades': return <Grades onBackToDashboard={() => navigate('dashboard')} />;
      case 'timetable': return <Timetable />;
      case 'classes': return <Classes selection={route.selection} />;
      case 'curriculum': return <Curriculum selection={route.selection} onNavigate={navigate} />;
      case 'fees': return <Fees />;
      case 'accounts': return <Accounts />;
      case 'reports': return <SchoolReports key="school" mode="school" />;
      case 'settings': return <Profile />;
      default: return null;
    }
  }

  return <div className="flex min-h-screen bg-[#f4f6fb]">
    <Sidebar currentTab={activeTab} onSelectTab={navigate} isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
    <div className="flex min-w-0 flex-1 flex-col lg:pl-[260px]">
      <Navbar currentTab={activeTab} onToggleSidebar={() => setSidebarOpen((open) => !open)} onNavigate={navigate} />
      <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
        {route.selection?.label && activeTab !== 'announcements' && <div className="mb-4 rounded-lg border border-violet-100 bg-violet-50 p-3 text-sm text-violet-900">
          <strong>{route.selection.label}</strong>{route.selection.detail && ' · ' + route.selection.detail}
        </div>}
        <Suspense fallback={<p role="status" className="py-3 text-sm text-slate-500">Loading page…</p>}>
          {content()}
        </Suspense>
      </main>
    </div>
  </div>;
}

export function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div role="status" className="flex min-h-screen items-center justify-center gap-2 bg-[#131728] text-white">
      <Loader2 className="h-6 w-6 animate-spin text-violet-400" /> Loading EduManage…
    </div>;
  }
  if (!user) return <LandingPage />;
  return <Workspace key={user.id + ':' + user.role} user={user} />;
}

export default App;
