import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  GraduationCap,
  CalendarCheck,
  CalendarRange,
  Wallet,
  FileSpreadsheet,
  BarChart3,
  Settings,
  LogOut,
  School,
  ChevronDown,
  ClipboardCheck,
  UserRound,
  ClipboardList,
  FileText,
  Palmtree,
  PenLine,
  BookOpen,
  Award,
} from 'lucide-react';

const ATTENDANCE_CHILDREN = [
  { id: 'attendance', label: 'Mark Attendance', icon: ClipboardCheck },
  { id: 'teacher-attendance', label: 'Teacher Attendance', icon: UserRound },
  { id: 'student-details', label: 'Student Details', icon: Users },
  { id: 'attendance-summary', label: 'Attendance Summary', icon: ClipboardList },
  { id: 'attendance-reports', label: 'Attendance Reports', icon: FileText },
  { id: 'leave-management', label: 'Leave Management', icon: Palmtree },
  { id: 'corrections', label: 'Corrections', icon: PenLine },
];

export const Sidebar = ({ currentTab, onSelectTab, isOpen, onClose }) => {
  const { user, logout, isAdmin, isTeacher, isStudent } = useAuth();
  const [attendanceOpen, setAttendanceOpen] = useState(true);

  let navItems = [];

  if (isStudent || user?.role === 'student') {
    navItems = [
      { id: 'dashboard', label: 'Student Dashboard', icon: LayoutDashboard },
      { id: 'classes', label: 'My Enrolled Courses', icon: BookOpen },
      { id: 'attendance', label: 'My Attendance', icon: CalendarCheck },
      { id: 'grades', label: 'Grades & Report Card', icon: Award },
      { id: 'settings', label: 'Profile & Settings', icon: Settings },
    ];
  } else if (isTeacher || user?.role === 'teacher') {
    navItems = [
      { id: 'dashboard', label: 'Teacher Dashboard', icon: LayoutDashboard },
      { id: 'attendance', label: 'Mark Attendance', icon: CalendarCheck },
      { id: 'classes', label: 'My Classes', icon: BookOpen },
      { id: 'students', label: 'Student Directory', icon: Users },
      { id: 'grades', label: 'Gradebook & Exams', icon: PenLine },
      { id: 'settings', label: 'Settings', icon: Settings },
    ];
  } else {
    // Admin (default)
    navItems = [
      { id: 'dashboard', label: 'Admin Dashboard', icon: LayoutDashboard },
      { id: 'admissions', label: 'Admissions', icon: UserPlus },
      { id: 'students', label: 'Students', icon: Users },
      { id: 'teachers', label: 'Teachers', icon: GraduationCap },
      {
        id: 'attendance-group',
        label: 'Attendance',
        icon: CalendarCheck,
        children: ATTENDANCE_CHILDREN,
      },
      { id: 'timetable', label: 'Timetable', icon: CalendarRange },
      { id: 'fees', label: 'Fees', icon: Wallet },
      { id: 'examinations', label: 'Examinations', icon: FileSpreadsheet },
      { id: 'reports', label: 'Reports', icon: BarChart3 },
      { id: 'settings', label: 'Settings', icon: Settings },
    ];
  }

  const selectTab = (id) => {
    onSelectTab(id);
    onClose?.();
  };

  const displayName = user?.name || (isAdmin ? 'Dr. Eleanor Vance' : isTeacher ? 'Prof. Sarah Smith' : 'Alex Morgan');
  const roleLabel = user?.role ? (user.role === 'admin' ? 'Administrator' : user.role === 'teacher' ? 'Faculty Teacher' : 'Student') : 'User';

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'U';

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs transition-opacity lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={`fixed bottom-0 left-0 top-0 z-40 flex w-[260px] flex-col bg-[#131728] text-slate-300 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[76px] items-center gap-3 px-5 border-b border-white/5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 shadow-md shadow-violet-600/30 text-white">
            <School className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-[17px] font-bold text-white tracking-tight leading-tight">EduManage</h1>
            <p className="text-[11px] font-medium text-slate-400">
              {isAdmin ? 'Admin Portal' : isTeacher ? 'Teacher Portal' : 'Student Portal'}
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3 text-sm font-medium">
          {navItems.map((item) => {
            const Icon = item.icon;
            if (item.children) {
              const childActive = item.children.some((child) => child.id === currentTab);
              return (
                <div key={item.id} className="pt-1">
                  <button
                    type="button"
                    onClick={() => setAttendanceOpen((open) => !open)}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-all ${
                      childActive
                        ? 'bg-white/5 text-white font-semibold'
                        : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </div>
                    <ChevronDown className={`h-4 w-4 transition ${attendanceOpen ? 'rotate-180' : ''}`} />
                  </button>
                  {attendanceOpen && (
                    <div className="ml-4 mt-1 space-y-0.5 border-l border-white/10 pl-3">
                      {item.children.map((child) => {
                        const ChildIcon = child.icon;
                        const isActive = currentTab === child.id;
                        return (
                          <button
                            key={child.id}
                            type="button"
                            onClick={() => selectTab(child.id)}
                            className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition ${
                              isActive
                                ? 'bg-violet-600 text-white font-semibold shadow-xs'
                                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                            }`}
                          >
                            <ChildIcon className="h-3.5 w-3.5" />
                            <span>{child.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            const isActive = currentTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => selectTab(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30 font-semibold'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/5 p-3 bg-[#0f1220]/50">
          <div className="mb-2 flex items-center justify-between gap-3 rounded-xl bg-white/5 p-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-600/20 text-xs font-bold text-violet-300 ring-1 ring-violet-500/30">
                {initials}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-white leading-tight">{displayName}</p>
                <p className="truncate text-[11px] capitalize text-slate-400">{roleLabel}</p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center justify-center gap-2 rounded-xl py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/10 hover:text-rose-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
};
