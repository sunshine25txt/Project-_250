import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Loader2,
  LogOut,
  Menu,
  School,
  Search,
  Settings,
  UserMinus,
  UserPlus,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getStatsApi } from '../../api/stats';
import { getClassesApi } from '../../api/classes';
import { buildDashboardModel } from './dashboardModel';
import { KpiCard } from './KpiCard';
import { WeeklyAttendanceChart } from './WeeklyAttendanceChart';
import { TodayDistributionChart } from './TodayDistributionChart';
import { ClassAttendancePanel } from './ClassAttendancePanel';
import { LowAttendanceAlert } from './LowAttendanceAlert';

const ADMIN_NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'admissions', label: 'Admissions', icon: UserPlus },
  { id: 'students', label: 'Students', icon: Users },
  { id: 'teachers', label: 'Teachers', icon: GraduationCap },
  {
    id: 'attendance',
    label: 'Attendance',
    icon: CalendarCheck,
    hasSubMenu: true,
    children: [
      { id: 'attendance', label: 'Mark Attendance' },
      { id: 'teacher-attendance', label: 'Teacher Attendance' },
      { id: 'student-details', label: 'Student Details' },
      { id: 'attendance-summary', label: 'Attendance Summary' },
      { id: 'attendance-reports', label: 'Attendance Reports' },
      { id: 'leave-management', label: 'Leave Management' },
      { id: 'corrections', label: 'Corrections' },
    ],
  },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
  { id: 'fees', label: 'Fees', icon: Wallet },
  { id: 'examinations', label: 'Examinations', icon: FileCheck2 },
  { id: 'reports', label: 'Reports', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const AdminDashboard = ({ onNavigate }) => {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState(null);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [attendanceOpen, setAttendanceOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const [statsData, classesData] = await Promise.all([
          getStatsApi().catch(() => null),
          getClassesApi().catch(() => []),
        ]);
        if (mounted) {
          setStats(statsData);
          setClasses(Array.isArray(classesData) ? classesData : []);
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

  const model = useMemo(() => buildDashboardModel(stats, classes), [stats, classes]);

  const dateLabel = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const displayName = user?.name || 'Dr. Eleanor Vance';
  const displayRole = 'Principal / Administrator';

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase() || 'EV';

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
    else if (value.includes('teacher')) goTo('teachers');
    else if (value.includes('attend')) goTo('attendance');
    else if (value.includes('fee')) goTo('fees');
    else if (value.includes('report') || value.includes('grade')) goTo('reports');
    else if (value.includes('class')) goTo('timetable');
    else if (value.includes('setting')) goTo('settings');
  };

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
              <p className="text-[11px] font-medium text-slate-400">Admin Portal</p>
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
          {ADMIN_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isDashboard = item.id === 'dashboard';
            const isActive = activeTab === item.id;

            if (item.hasSubMenu) {
              return (
                <div key={item.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setAttendanceOpen((prev) => !prev)}
                    className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left transition-all ${
                      isActive || activeTab.includes('attendance')
                        ? 'text-white bg-white/5'
                        : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Icon className="h-4 w-4 text-slate-400" />
                      <span>{item.label}</span>
                    </div>
                    <ChevronDown
                      className={`h-4 w-4 text-slate-400 transition-transform duration-200 ${
                        attendanceOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {attendanceOpen && (
                    <div className="ml-4 pl-3 border-l border-white/10 space-y-0.5 py-1">
                      {item.children.map((sub) => {
                        const isSubActive = activeTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => goTo(sub.id)}
                            className={`flex w-full items-center rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                              isSubActive
                                ? 'bg-violet-600/30 text-violet-300 font-semibold'
                                : 'text-slate-400 hover:bg-white/5 hover:text-slate-200'
                            }`}
                          >
                            {sub.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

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
                <p className="truncate text-[11px] font-medium text-slate-400">Admin</p>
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
                Admin Dashboard
              </h1>
              <p className="text-xs font-medium text-slate-400">Academic Year 2024–25</p>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4">
            <form onSubmit={handleSearch} className="relative hidden md:block">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search students, teachers, classes..."
                className="h-10 w-64 rounded-full border border-slate-200 bg-slate-50/80 pl-10 pr-4 text-xs font-medium text-slate-700 placeholder-slate-400 outline-none transition focus:border-violet-400 focus:bg-white focus:ring-3 focus:ring-violet-100 lg:w-80"
              />
            </form>

            <button
              type="button"
              className="relative flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              <span className="absolute top-2 right-2.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white" />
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
                Loading Admin Metrics...
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* 8 Stats Cards */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <KpiCard
                  title="TOTAL STUDENTS"
                  value={model.kpis.totalStudents.toLocaleString()}
                  subtitle="Enrolled this year"
                  icon={Users}
                  tone="blue"
                  change="+ 4.2%"
                  trend="up"
                />
                <KpiCard
                  title="PRESENT TODAY"
                  value={model.kpis.presentToday.toLocaleString()}
                  subtitle={`${model.kpis.presentPct}% attendance`}
                  icon={CheckCircle2}
                  tone="emerald"
                />
                <KpiCard
                  title="ABSENT TODAY"
                  value={model.kpis.absentToday.toLocaleString()}
                  subtitle={`${model.kpis.absentPct}% of students`}
                  icon={UserMinus}
                  tone="rose"
                />
                <KpiCard
                  title="ON LEAVE"
                  value={model.kpis.onLeave.toLocaleString()}
                  subtitle={`${model.kpis.leavePct}% of students`}
                  icon={CalendarDays}
                  tone="violet"
                />
                <KpiCard
                  title="TOTAL TEACHERS"
                  value={model.kpis.totalTeachers.toLocaleString()}
                  subtitle={`Present: ${model.kpis.teachersPresent} today`}
                  icon={GraduationCap}
                  tone="sky"
                />
                <KpiCard
                  title="CLASSES TODAY"
                  value={model.kpis.classesToday.toLocaleString()}
                  subtitle="8 periods active"
                  icon={BookOpen}
                  tone="amber"
                />
                <KpiCard
                  title="ATTENDANCE SUBMITTED"
                  value={`${model.kpis.submitted}/${model.kpis.classesToday}`}
                  subtitle={`${model.kpis.pending} classes pending`}
                  icon={CalendarCheck}
                  tone="indigo"
                />
                <KpiCard
                  title="AVG ATTENDANCE"
                  value={`${model.kpis.avgAttendance}%`}
                  subtitle="This academic year"
                  icon={Activity}
                  tone="teal"
                  change="+ 2.1%"
                  trend="up"
                />
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="xl:col-span-7">
                  <WeeklyAttendanceChart
                    data={model.weeklyTrend}
                    onViewAll={() => onNavigate('attendance-reports')}
                  />
                </div>
                <div className="xl:col-span-5">
                  <TodayDistributionChart data={model.distribution} dateLabel={dateLabel} />
                </div>
              </div>

              {/* Class Progress & Alerts */}
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                <div className="xl:col-span-7">
                  <ClassAttendancePanel
                    rows={model.classAttendance}
                    onViewAll={() => onNavigate('attendance-reports')}
                  />
                </div>
                <div className="xl:col-span-5">
                  <LowAttendanceAlert
                    students={model.lowAttendance.students}
                    onReview={() => onNavigate('attendance')}
                  />
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
