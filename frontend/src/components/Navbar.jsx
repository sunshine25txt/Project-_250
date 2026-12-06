import React, { useEffect, useRef, useState } from 'react';
import { Bell, ChevronDown, LogOut, Menu, Search, UserRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { saveOperation, useOperationQuery } from '../api/operations';
import { Feedback } from './OperationsUI';

const PAGE_TITLES = {
  dashboard: 'Dashboard', admissions: 'Admissions', students: 'Students', teachers: 'Teachers',
  attendance: 'Student Attendance', 'teacher-attendance': 'Teacher Attendance',
  'student-details': 'Student Details', 'attendance-summary': 'Attendance Summary',
  'attendance-reports': 'Attendance Reports', 'leave-management': 'Leave Management',
  corrections: 'Attendance Corrections', timetable: 'Timetable', classes: 'Classes',
  curriculum: 'Curriculum', fees: 'Fees', examinations: 'Examinations', grades: 'Marksheets',
  reports: 'School Reports', settings: 'Profile', accounts: 'Accounts',
  announcements: 'Announcements',
};

export const announcementsChanged = () => window.dispatchEvent(new Event('announcements-changed'));

function searchDestination({ kind }, role) {
  if (kind === 'announcement') return 'announcements';
  if (kind === 'class') return 'classes';
  if (kind === 'exam') return role === 'student' ? 'grades' : 'examinations';
  if (kind === 'invoice') return 'fees';
  if (kind === 'subject') return role === 'teacher' ? 'classes' : 'curriculum';
  if (kind === 'teacher') return role === 'admin' ? 'teachers' : null;
  if (kind === 'student') return role === 'student' ? 'settings' : 'students';
  return null;
}

export function Navbar({ currentTab, onToggleSidebar, onNavigate }) {
  const { user, logout } = useAuth();
  const [query, setQuery] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [open, setOpen] = useState('');
  const [revision, setRevision] = useState(0);
  const menuRef = useRef(null);
  const results = useOperationQuery(open === 'search' && searchTerm ? '/search' : '', { q: searchTerm });
  const unread = useOperationQuery('/announcements/unread', {}, revision);
  const announcements = useOperationQuery(open === 'notifications' ? '/announcements' : '', { limit: 5 }, revision);
  const [notificationError, setNotificationError] = useState('');

  useEffect(() => {
    function onOutside(event) {
      if (!menuRef.current?.contains(event.target)) setOpen('');
    }
    function onEscape(event) {
      if (event.key === 'Escape') setOpen('');
    }
    function refreshUnread() {
      setRevision((value) => value + 1);
    }
    function refreshWhenVisible() {
      if (document.visibilityState === 'visible') refreshUnread();
    }
    const timer = window.setInterval(refreshWhenVisible, 60_000);
    document.addEventListener('pointerdown', onOutside);
    document.addEventListener('keydown', onEscape);
    window.addEventListener('announcements-changed', refreshUnread);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('pointerdown', onOutside);
      document.removeEventListener('keydown', onEscape);
      window.removeEventListener('announcements-changed', refreshUnread);
    };
  }, []);

  function toggle(menu) {
    setOpen((previous) => previous === menu ? '' : menu);
    if (menu === 'notifications') setNotificationError('');
  }

  function navigate(tab, selection = null) {
    setOpen('');
    onNavigate(tab, selection);
  }

  function search(event) {
    event.preventDefault();
    const value = query.trim();
    if (value.length < 2) return;
    setSearchTerm(value);
    setOpen('search');
  }

  async function markAllRead() {
    try {
      await saveOperation('put', '/announcements/read');
      setNotificationError('');
      announcementsChanged();
    } catch (error) {
      setNotificationError(error.response?.data?.error || 'Could not mark notifications as read.');
    }
  }

  const initials = user?.name?.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U';

  return <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between gap-4 border-b border-slate-100 bg-white/90 px-4 backdrop-blur-md sm:px-6">
    <div className="flex min-w-0 items-center gap-3">
      <button type="button" onClick={onToggleSidebar} className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Open navigation">
        <Menu className="h-5 w-5" />
      </button>
      <h2 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{PAGE_TITLES[currentTab] || 'Dashboard'}</h2>
    </div>
    <div ref={menuRef} className="flex items-center gap-2 sm:gap-3">
      <div>
        <form onSubmit={search} className="hidden items-center overflow-hidden rounded-full border border-slate-200 bg-slate-50 md:flex" role="search">
          <input aria-label="Search school records" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={100}
            placeholder="Search school records" className="h-10 w-48 bg-transparent pl-4 text-sm text-slate-700 outline-none lg:w-60" />
          <button aria-label="Search" type="submit" className="px-3 text-slate-600"><Search className="h-4 w-4" /></button>
        </form>
        <button aria-label="Search" aria-expanded={open === 'search'} type="button" className="rounded-full border border-slate-200 p-2.5 text-slate-500 md:hidden" onClick={() => toggle('search')}>
          <Search className="h-4 w-4" />
        </button>
        {open === 'search' && <div className="absolute right-2 top-[66px] w-[min(24rem,calc(100vw-1rem))] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl sm:right-6">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-slate-800">Search results</p>
            <button aria-label="Close search" type="button" onClick={() => setOpen('')} className="text-slate-500"><X className="h-4 w-4" /></button>
          </div>
          <form onSubmit={search} className="mb-2 flex items-center gap-2 md:hidden" role="search">
            <input aria-label="Search school records" value={query} onChange={(e) => setQuery(e.target.value)} maxLength={100} placeholder="Name, class, subject…" className="w-full rounded-lg border border-slate-200 p-2 text-sm" />
            <button aria-label="Submit search" type="submit" className="rounded-lg border p-2"><Search className="h-4 w-4" /></button>
          </form>
          <Feedback error={results.error} loading={results.loading} />
          {!results.error && !results.loading && !searchTerm && <p className="text-sm text-slate-500">Enter at least two characters.</p>}
          {results.data?.length === 0 && <p className="text-sm text-slate-500">No records match this search.</p>}
          <ul className="max-h-72 overflow-y-auto">
            {results.data?.map((row) => {
              const target = searchDestination(row, user.role);
              const content = <><span className="font-semibold text-slate-800">{row.label}</span><span className="block text-xs text-slate-500"><span className="capitalize">{row.kind}</span>{row.detail && ' · ' + row.detail}</span></>;
              return <li className="border-t border-slate-100" key={row.kind + row.id}>
                {target ? <button type="button" className="w-full rounded-lg p-2 text-left text-sm hover:bg-slate-100" onClick={() => navigate(target, row)}>{content}</button> : <div className="p-2 text-sm">{content}</div>}
              </li>;
            })}
          </ul>
        </div>}
      </div>
      <div className="relative">
        <button type="button" aria-expanded={open === 'notifications'} onClick={() => toggle('notifications')}
          className="relative rounded-full border border-slate-200 p-2.5 text-slate-500 hover:bg-slate-50"
          aria-label={unread.data?.count ? 'Notifications, ' + unread.data.count + ' unread' : 'Notifications'}>
          <Bell className="h-4 w-4" />
          {unread.data?.count > 0 && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />}
        </button>
        {open === 'notifications' && <div className="absolute right-0 mt-2 w-[min(19rem,calc(100vw-4.5rem))] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl">
          <div className="flex items-center justify-between gap-2 pb-2">
            <p className="text-sm font-bold text-slate-800">Notifications</p>
            {unread.data?.count > 0 && <button type="button" className="text-xs font-semibold text-black hover:text-slate-700" onClick={markAllRead}>Mark all read</button>}
          </div>
          <Feedback error={notificationError || announcements.error || unread.error} loading={announcements.loading} />
          {announcements.data?.length === 0 && <p className="text-sm text-slate-500">No announcements yet.</p>}
          {announcements.data?.map((row) => <button key={row.id} type="button" onClick={() => navigate('announcements', { kind: 'announcement', id: row.id })}
            className="block w-full rounded-lg border-t border-slate-100 p-2 text-left text-sm text-slate-700 hover:bg-slate-50">
            <span className={row.read ? '' : 'font-bold'}>{row.title}</span>{!row.read && <span className="ml-2 text-xs font-semibold text-violet-700">New</span>}
          </button>)}
          <button type="button" className="mt-2 text-sm font-semibold text-black hover:text-slate-700" onClick={() => navigate('announcements')}>All announcements</button>
        </div>}
      </div>
      <div className="relative">
        <button type="button" aria-label="Account menu" aria-expanded={open === 'profile'} onClick={() => toggle('profile')}
          className="flex items-center gap-2 rounded-full border border-slate-200 py-1 pl-1 pr-2 hover:bg-slate-50">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white">{initials}</span>
          <span className="hidden text-left sm:block">
            <span className="block text-sm font-semibold text-slate-800">{user?.name}</span>
            <span className="block text-xs capitalize text-slate-500">{user?.role}</span>
          </span>
          <ChevronDown className="h-4 w-4 text-slate-400" />
        </button>
        {open === 'profile' && <div className="absolute right-0 mt-2 w-44 overflow-hidden rounded-xl border border-slate-100 bg-white py-1 shadow-xl">
          <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50" onClick={() => navigate('settings')}>
            <UserRound className="h-4 w-4" /> Profile
          </button>
          <button type="button" className="flex w-full items-center gap-2 px-3 py-2 text-sm text-rose-700 hover:bg-rose-50" onClick={logout}>
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>}
      </div>
    </div>
  </header>;
}
