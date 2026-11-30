import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Search,
  Settings,
  UserRound,
} from 'lucide-react';

const PAGE_TITLES = {
  dashboard: 'Dashboard',
  admissions: 'Admissions',
  students: 'Students',
  teachers: 'Teachers',
  attendance: 'Mark Attendance',
  'teacher-attendance': 'Teacher Attendance',
  'student-details': 'Student Details',
  'attendance-summary': 'Attendance Summary',
  'attendance-reports': 'Attendance Reports',
  'leave-management': 'Leave Management',
  corrections: 'Corrections',
  timetable: 'Timetable',
  classes: 'Timetable',
  fees: 'Fees',
  examinations: 'Examinations',
  grades: 'Examinations',
  reports: 'Reports',
  settings: 'Settings',
};

export const Navbar = ({ currentTab, onToggleSidebar, onNavigate }) => {
  const { user, logout } = useAuth();
  const [academicYear, setAcademicYear] = useState('2024-25');
  const [query, setQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifyOpen, setNotifyOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    const onClick = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        setProfileOpen(false);
        setNotifyOpen(false);
      }
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const initials = user?.name
    ?.split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'U';

  const handleSearch = (event) => {
    event.preventDefault();
    const value = query.trim().toLowerCase();
    if (!value) return;
    if (value.includes('student')) onNavigate?.('students');
    else if (value.includes('teacher') || value.includes('faculty')) onNavigate?.('teachers');
    else if (value.includes('attend')) onNavigate?.('attendance');
    else if (value.includes('exam') || value.includes('grade')) onNavigate?.('examinations');
    else if (value.includes('fee')) onNavigate?.('fees');
    else onNavigate?.('dashboard');
  };

  return (
    <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-slate-100 bg-white/90 px-4 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
            {PAGE_TITLES[currentTab] || 'Dashboard'}
          </h2>
          <label className="mt-1 hidden items-center gap-2 text-xs text-slate-500 sm:flex">
            Academic Year
            <select
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="h-6 rounded-md border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-700 outline-none focus:border-violet-300 focus:ring-2 focus:ring-violet-100"
            >
              <option value="2024-25">2024-25</option>
              <option value="2025-26">2025-26</option>
              <option value="2023-24">2023-24</option>
            </select>
          </label>
        </div>
      </div>

      <div ref={menuRef} className="flex items-center gap-2 sm:gap-3">
        <form onSubmit={handleSearch} className="relative hidden md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search students, classes..."
            className="h-10 w-56 rounded-full border border-slate-200 bg-slate-50 pl-9 pr-4 text-sm text-slate-700 outline-none transition focus:border-violet-300 focus:bg-white focus:ring-2 focus:ring-violet-100 lg:w-72"
          />
        </form>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setNotifyOpen((open) => !open);
              setProfileOpen(false);
            }}
            className="relative rounded-full border border-slate-200 p-2.5 text-slate-500 transition hover:bg-slate-50"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
          </button>
          {notifyOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-slate-100 bg-white p-3 shadow-xl">
              <p className="px-1 pb-2 text-xs font-bold uppercase tracking-wider text-slate-400">Notifications</p>
              <div className="space-y-2 text-sm">
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-slate-600">4 classes still pending attendance today.</p>
                <p className="rounded-xl bg-slate-50 px-3 py-2 text-slate-600">8 students are below 75% attendance.</p>
              </div>
            </div>
          )}
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setProfileOpen((open) => !open);
              setNotifyOpen(false);
            }}
            className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-2.5 transition hover:bg-slate-50"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">
              {initials}
            </span>
            <span className="hidden text-left sm:block">
              <span className="block text-sm font-semibold leading-tight text-slate-800">{user?.name}</span>
              <span className="block text-[11px] capitalize text-slate-500">{user?.role}</span>
            </span>
            <ChevronDown className="h-4 w-4 text-slate-400" />
          </button>
          {profileOpen && (
            <div className="absolute right-0 mt-2 w-52 overflow-hidden rounded-2xl border border-slate-100 bg-white py-1 shadow-xl">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate?.('settings');
                }}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
              >
                <UserRound className="h-4 w-4" /> Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  setProfileOpen(false);
                  onNavigate?.('settings');
                }}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-50"
              >
                <Settings className="h-4 w-4" /> Settings
              </button>
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-rose-600 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
