import React, { useState, useEffect } from 'react';
import { useAuth } from './context/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { Dashboard } from './pages/Dashboard';
import { Classes } from './pages/Classes';
import { Students } from './pages/Students';
import { Teachers } from './pages/Teachers';
import { Attendance } from './pages/Attendance';
import { Grades } from './pages/Grades';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { Sidebar } from './components/Sidebar';
import { Navbar } from './components/Navbar';
import { Loader2 } from 'lucide-react';

const ROLE_ALLOWED_TABS = {
  admin: [
    'dashboard',
    'attendance-summary',
    'students',
    'student-details',
    'teachers',
    'attendance',
    'teacher-attendance',
    'attendance-reports',
    'leave-management',
    'corrections',
    'examinations',
    'grades',
    'timetable',
    'classes',
    'admissions',
    'fees',
    'reports',
    'settings',
  ],
  teacher: [
    'dashboard',
    'attendance-summary',
    'classes',
    'timetable',
    'students',
    'student-details',
    'attendance',
    'teacher-attendance',
    'examinations',
    'grades',
    'settings',
  ],
  student: [
    'dashboard',
    'classes',
    'timetable',
    'attendance',
    'examinations',
    'grades',
    'settings',
  ],
};

export function App() {
  const { user, loading, isAdmin, isTeacher, isStudent } = useAuth();
  const [currentTab, setCurrentTab] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Reset to dashboard on user change or login
  useEffect(() => {
    setCurrentTab('dashboard');
  }, [user?.id, user?.role]);

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#131728] text-white">
        <Loader2 className="mb-3 h-10 w-10 animate-spin text-violet-400" />
        <p className="text-sm font-semibold tracking-wider text-slate-400">Loading EduManage...</p>
      </div>
    );
  }

  if (!user) {
    return <LandingPage />;
  }

  // Determine user role and allowed routes
  const userRole = user.role || 'student';
  const allowedTabs = ROLE_ALLOWED_TABS[userRole] || ROLE_ALLOWED_TABS.student;

  // Route protection: if currentTab is not allowed, redirect to dashboard
  const activeTab = allowedTabs.includes(currentTab) ? currentTab : 'dashboard';

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
      case 'attendance-summary':
        return <Dashboard onNavigate={setCurrentTab} />;
      case 'students':
      case 'student-details':
        return isAdmin || isTeacher ? (
          <Students />
        ) : (
          <Dashboard onNavigate={setCurrentTab} />
        );
      case 'teachers':
        return isAdmin ? <Teachers /> : <Dashboard onNavigate={setCurrentTab} />;
      case 'attendance':
      case 'teacher-attendance':
        return <Attendance />;
      case 'examinations':
      case 'grades':
        return <Grades />;
      case 'timetable':
      case 'classes':
        return <Classes />;
      case 'admissions':
        return isAdmin ? (
          <PlaceholderPage
            title="Admissions"
            description="Track applications, interviews, and enrollment decisions from one intake workspace."
          />
        ) : (
          <Dashboard onNavigate={setCurrentTab} />
        );
      case 'attendance-reports':
        return isAdmin ? (
          <PlaceholderPage
            title="Attendance Reports"
            description="Export class, student, and monthly attendance reports for administration."
          />
        ) : (
          <Dashboard onNavigate={setCurrentTab} />
        );
      case 'leave-management':
        return isAdmin ? (
          <PlaceholderPage
            title="Leave Management"
            description="Approve student and staff leave requests against the school calendar."
          />
        ) : (
          <Dashboard onNavigate={setCurrentTab} />
        );
      case 'corrections':
        return isAdmin ? (
          <PlaceholderPage
            title="Attendance Corrections"
            description="Review and lock attendance edits submitted by class teachers."
          />
        ) : (
          <Dashboard onNavigate={setCurrentTab} />
        );
      case 'fees':
        return isAdmin ? (
          <PlaceholderPage
            title="Fees"
            description="Collect tuition, generate invoices, and follow up on outstanding balances."
          />
        ) : (
          <Dashboard onNavigate={setCurrentTab} />
        );
      case 'reports':
        return isAdmin ? (
          <PlaceholderPage
            title="Reports"
            description="Academic, attendance, and finance reports will be centralized in this module."
          />
        ) : (
          <Dashboard onNavigate={setCurrentTab} />
        );
      case 'settings':
        return (
          <PlaceholderPage
            title="Settings"
            description="Configure campus profile, academic year, roles, and notification preferences."
          />
        );
      default:
        return <Dashboard onNavigate={setCurrentTab} />;
    }
  };

  const isDashboard = activeTab === 'dashboard' || activeTab === 'attendance-summary';

  if (isDashboard) {
    return <Dashboard onNavigate={setCurrentTab} />;
  }

  return (
    <div className="flex min-h-screen bg-[#f4f6fb]">
      <Sidebar
        currentTab={activeTab}
        onSelectTab={setCurrentTab}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col lg:pl-[260px]">
        <Navbar
          currentTab={activeTab}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          onNavigate={setCurrentTab}
        />
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}

export default App;
