import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  Clock,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  PenLine,
  School,
  Search,
  Settings,
  UserCheck,
  Users,
  X,
  Bell,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getClassesApi } from '../../api/classes';
import { getStatsApi } from '../../api/stats';
import { KpiCard } from './KpiCard';
import { WeeklyAttendanceChart } from './WeeklyAttendanceChart';
import { TodayDistributionChart } from './TodayDistributionChart';

const TEACHER_NAV_ITEMS = [
  { id: 'dashboard', label: 'Teacher Dashboard', icon: LayoutDashboard },
  { id: 'attendance', label: 'Mark Attendance', icon: CalendarCheck },
  { id: 'classes', label: 'My Classes', icon: BookOpen },
  { id: 'students', label: 'Student Directory', icon: Users },
  { id: 'grades', label: 'Gradebook & Exams', icon: PenLine },
  { id: 'settings', label: 'My Profile & Settings', icon: Settings },
];

export const TeacherDashboard = ({ onNavigate }) => {
  const { user, logout } = useAuth();
  const [classes, setClasses] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [classesData, statsData] = await Promise.all([
          getClassesApi().catch(() => []),
          getStatsApi().catch(() => null),
        ]);
        if (mounted) {
          setClasses(Array.isArray(classesData) ? classesData : []);
          setStats(statsData);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const dateLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const displayName = user?.name || 'Prof. Sarah Smith';
  const displayRole = user?.role ? `${user.role.toUpperCase()} · Faculty` : 'Teacher';

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'SS';

  // Filter classes taught by this teacher (or show classes if admin/teacher fallback)
  const myClasses = classes.filter((c) => !user?.id || c.teacher_id === user.id || classes.length <= 4);
  const totalStudentsInClasses = myClasses.reduce((acc, c) => acc + (c.student_count || 28), 0);

  const goTo = (id) => {
    setActiveTab(id);
    setSidebarOpen(false);
    if (onNavigate) {
      onNavigate(id);
    }
  };

  const handleSearch = (e) => {
    e.preventDefault();
    const value = query.trim().toLowerCase();
    if (!value) return;
    if (value.includes('student')) goTo('students');
    else if (value.includes('attend')) goTo('attendance');
    else if (value.includes('grade') || value.includes('exam')) goTo('grades');
    else if (value.includes('class') || value.includes('time')) goTo('classes');
    else if (value.includes('setting')) goTo('settings');
  };

  const teacherWeeklyData = [
    { day: 'Mon', present: 54, absent: 4, late: 2 },
    { day: 'Tue', present: 56, absent: 3, late: 1 },
    { day: 'Wed', present: 52, absent: 6, late: 2 },
    { day: 'Thu', present: 57, absent: 2, late: 1 },
    { day: 'Fri', present: 51, absent: 7, late: 2 },
    { day: 'Sat', present: 48, absent: 9, late: 3 },
  ];

  const teacherDistribution = [
    { name: 'Present', value: 54, color: '#10b981' },
    { name: 'Absent', value: 4, color: '#ef4444' },
    { name: 'Late', value: 2, color: '#f59e0b' },
    { name: 'Leave', value: 1, color: '#8b5cf6' },
  ];

  return (
    <div className="flex min-h-screen w-full bg-[#f4f6fb] font-sans antialiased text-slate-800">
      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs transition-opacity lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Dark Sidebar */}
      <aside
        className={`fixed bottom-0 left-0 top-0 z-50 flex w-[260px] flex-col bg-[#131728] text-slate-300 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-[76px] items-center justify-between px-5 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 shadow-md shadow-violet-600/30 text-white">
              <School className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[17px] font-bold text-white tracking-tight leading-tight">
                EduManage
              </div>
              <p className="text-[11px] font-medium text-slate-400">Teacher Portal</p>
            </div>
          </div>
          <button
            type="button"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1 text-sm font-medium">
          {TEACHER_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isDashboard = item.id === 'dashboard';
            const isActive = activeTab === item.id;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => goTo(item.id)}
                className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left transition-all ${
                  isDashboard
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30 font-semibold'
                    : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <Icon className={`h-4 w-4 ${isDashboard ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/5 bg-[#0f1220]/50">
          <div className="flex items-center justify-between gap-3 rounded-xl bg-white/5 p-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-600/20 text-xs font-bold text-violet-300 ring-1 ring-violet-500/30">
                {initials}
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white leading-tight">{displayName}</p>
                <p className="truncate text-[11px] font-medium text-slate-400">Faculty Teacher</p>
              </div>
            </div>
            {logout && (
              <button
                type="button"
                onClick={logout}
                title="Log out"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-rose-400 transition"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[260px]">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-[76px] items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 sm:px-8 backdrop-blur-md">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-xl font-black tracking-tight text-slate-800 sm:text-2xl leading-tight">
                Teacher Dashboard
              </h1>
              <p className="text-xs font-medium text-slate-400">{dateLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <form onSubmit={handleSearch} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students, classes..."
                className="h-10 w-64 rounded-full border border-slate-200 bg-slate-50/80 pl-10 pr-4 text-xs font-medium text-slate-700 placeholder-slate-400 outline-none transition focus:border-violet-400 focus:bg-white focus:ring-3 focus:ring-violet-100 lg:w-80"
              />
            </form>

            <button
              type="button"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-violet-500 ring-2 ring-white" />
            </button>

            <button
              type="button"
              onClick={() => goTo('settings')}
              className="flex items-center gap-2.5 rounded-full border border-slate-200 bg-white py-1.5 pl-1.5 pr-3.5 transition hover:bg-slate-50 hover:border-slate-300"
            >
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-xs font-bold text-white shadow-xs">
                {initials}
              </div>
              <div className="hidden text-left sm:block">
                <div className="text-xs font-bold leading-tight text-slate-800">{displayName}</div>
                <div className="text-[10px] font-medium text-slate-400">{displayRole}</div>
              </div>
            </button>
          </div>
        </header>

        {/* Dashboard Main Content */}
        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 sm:p-6 lg:p-8">
          {loading ? (
            <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-slate-400">
              <Loader2 className="h-8 w-8 animate-spin text-violet-600" />
              <p className="text-xs font-semibold tracking-wider text-slate-500 uppercase">
                Loading Teacher Workspace...
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Teacher Welcome Banner & Quick Action Buttons */}
              <div className="flex flex-col gap-4 rounded-3xl bg-gradient-to-r from-violet-600 to-indigo-700 p-6 text-white shadow-lg shadow-violet-600/15 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold backdrop-blur-xs">
                    <Sparkles className="h-3.5 w-3.5 text-amber-300" />
                    <span>Active Teaching Session</span>
                  </div>
                  <h2 className="mt-2 text-2xl font-black tracking-tight">
                    Welcome back, {displayName}!
                  </h2>
                  <p className="mt-1 text-xs text-violet-100">
                    You have {myClasses.length} assigned classes today. Ensure daily attendance is recorded.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={() => goTo('attendance')}
                    className="flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-violet-900 shadow-md transition hover:bg-violet-50 active:scale-95"
                  >
                    <CalendarCheck className="h-4 w-4 text-violet-600" />
                    <span>Take Attendance</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => goTo('grades')}
                    className="flex items-center gap-2 rounded-xl bg-white/10 px-4 py-2.5 text-xs font-bold text-white backdrop-blur-xs transition hover:bg-white/20 active:scale-95 border border-white/20"
                  >
                    <PenLine className="h-4 w-4" />
                    <span>Enter Grades</span>
                  </button>
                </div>
              </div>

              {/* Teacher 4 Key Metrics */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  title="MY ASSIGNED CLASSES"
                  value={myClasses.length || 2}
                  subtitle="Active sections"
                  icon={BookOpen}
                  tone="blue"
                />
                <KpiCard
                  title="ENROLLED STUDENTS"
                  value={totalStudentsInClasses || 58}
                  subtitle="Across all sections"
                  icon={Users}
                  tone="emerald"
                />
                <KpiCard
                  title="TODAY'S ATTENDANCE"
                  value="94.8%"
                  subtitle="In my classrooms"
                  icon={CheckCircle2}
                  tone="teal"
                  change="+ 1.4%"
                  trend="up"
                />
                <KpiCard
                  title="ATTENDANCE STATUS"
                  value="Ready"
                  subtitle="Roll call open"
                  icon={ClipboardCheck}
                  tone="violet"
                />
              </div>

              {/* My Classes List & Schedule */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="xl:col-span-7">
                  <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] lg:p-6">
                    <div className="mb-4 flex items-center justify-between">
                      <div>
                        <h3 className="text-base font-bold text-slate-800">My Class Sections</h3>
                        <p className="mt-0.5 text-xs text-slate-400">Class schedule & roster access</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => goTo('classes')}
                        className="text-xs font-bold text-violet-600 hover:text-violet-700"
                      >
                        View Timetable →
                      </button>
                    </div>

                    <div className="space-y-3">
                      {myClasses.length === 0 ? (
                        <p className="text-xs text-slate-400">No classes assigned yet.</p>
                      ) : (
                        myClasses.map((cls) => (
                          <div
                            key={cls.id}
                            className="flex flex-col justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 p-4 transition hover:bg-slate-50 sm:flex-row sm:items-center"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-slate-800">{cls.name}</span>
                                <span className="rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-600 border border-violet-100">
                                  {cls.section}
                                </span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-400">
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3.5 w-3.5" />
                                  {cls.schedule || 'Mon, Wed (09:00 - 10:30)'}
                                </span>
                                <span>·</span>
                                <span>Room: {cls.room || 'Room 301'}</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => goTo('attendance')}
                              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-violet-700"
                            >
                              <span>Mark Sheet</span>
                              <ChevronRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                <div className="xl:col-span-5">
                  <TodayDistributionChart data={teacherDistribution} dateLabel="Today's Section Roster" />
                </div>
              </div>

              {/* Weekly Trend for Teacher's Classes */}
              <div>
                <WeeklyAttendanceChart
                  data={teacherWeeklyData}
                  onViewAll={() => goTo('attendance')}
                />
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
