import React, { useState } from 'react';
import { BookOpen, CalendarCheck, ClipboardCheck, Clock, GraduationCap, Users, UserCheck, UserX, Wallet } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useOperationQuery, schoolDate } from '../api/operations';
import { ClassAttendancePanel, KpiCard, LowAttendanceAlert, TodayDistributionChart, WeeklyAttendanceChart } from '../components/dashboard/DashboardWidgets';
import { Feedback, Field, inputClass, PageHeading, panelClass, secondaryClass } from '../components/OperationsUI';

const currency = new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' });

function distribution(counts) {
  return [
    { name: 'Present', value: counts.present, color: '#10b981' },
    { name: 'Absent', value: counts.absent, color: '#ef4444' },
    { name: 'Late', value: counts.late, color: '#f59e0b' },
    { name: 'Excused', value: counts.excused, color: '#8b5cf6' },
  ];
}

function attendanceRate(counts) {
  const total = counts.total - counts.excused;
  return total ? ((counts.present + counts.late) * 100 / total).toFixed(1) : '0.0';
}

export function Dashboard({ onNavigate }) {
  const { user, isAdmin, isStudent } = useAuth();
  const [date, setDate] = useState(schoolDate);
  const [period, setPeriod] = useState('');
  const stats = useOperationQuery('/stats', { date, academic_period_id: period });
  const periods = useOperationQuery('/academic/periods');
  const grades = useOperationQuery(isStudent ? '/grades' : '');
  const fees = useOperationQuery(isStudent ? '/fees' : '');
  const data = stats.data;
  const unpaid = fees.data?.filter(({ status }) => status !== 'paid')
    .reduce((sum, fee) => sum + Number(fee.outstanding_amount ?? fee.amount), 0);
  const attendancePage = isAdmin ? 'attendance-reports' : isStudent ? 'attendance' : 'attendance-summary';

  return <div className="space-y-6">
    <PageHeading title={user?.name ? 'Welcome, ' + user.name : 'Dashboard'}>
      <div className="flex flex-wrap gap-3">
        <Field label="Attendance date">
          <input className={inputClass} type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </Field>
        <Field label="Academic period">
          <select className={inputClass} value={period} onChange={(event) => {
            const selection = periods.data?.find(({ id }) => String(id) === event.target.value);
            setPeriod(event.target.value);
            if (selection && (date < selection.starts_on || date > selection.ends_on)) setDate(selection.ends_on < schoolDate() ? selection.ends_on : selection.starts_on);
          }}>
            <option value="">Period on selected date</option>
            {periods.data?.map((row) => <option value={row.id} key={row.id}>{row.name} · {row.starts_on}</option>)}
          </select>
        </Field>
      </div>
    </PageHeading>
    <Feedback error={stats.error || periods.error} loading={stats.loading} />
    {data && <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {isStudent ? <>
          <KpiCard title="Enrolled classes" value={data.total_classes} icon={BookOpen} />
          <KpiCard title="Attendance this week" value={attendanceRate(data.weekly) + '%'} icon={CalendarCheck} />
          <KpiCard title="Available marks" value={grades.data?.length ?? '—'} icon={GraduationCap} tone="emerald" />
          <KpiCard title="Outstanding fees" value={unpaid == null ? '—' : currency.format(unpaid)} icon={Wallet} tone="amber" />
        </> : <>
          <KpiCard title={isAdmin && !period ? 'Active students' : 'Enrolled students'} value={data.total_students} icon={Users} />
          <KpiCard title="Recorded present" value={data.daily.present} icon={UserCheck} tone="emerald" />
          <KpiCard title="Recorded absent" value={data.daily.absent} icon={UserX} tone="rose" />
          <KpiCard title="Attendance sheets" value={data.submitted_sheets + ' / ' + data.expected_sheets} subtitle="Complete sheets on selected date" icon={ClipboardCheck} tone="sky" />
          <KpiCard title="Classes in scope" value={data.total_classes} icon={BookOpen} tone="violet" />
          <KpiCard title="Attendance this week" value={attendanceRate(data.weekly) + '%'} icon={CalendarCheck} />
          {isAdmin && <>
            <KpiCard title="Active teachers" value={data.total_teachers} icon={GraduationCap} tone="violet" />
            <KpiCard title="Teacher presence" value={data.teachers_present} subtitle="Recorded present or late" icon={Clock} tone="teal" />
          </>}
        </>}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <WeeklyAttendanceChart
          data={data.weekly_trend.map((row) => ({ ...row, day: new Date(row.day + 'T12:00:00+06:00').toLocaleDateString('en-BD', { weekday: 'short', timeZone: 'Asia/Dhaka' }) }))}
          onViewAll={() => onNavigate(attendancePage)}
        />
        <TodayDistributionChart data={distribution(data.daily)} dateLabel={date} />
        {!isStudent && <>
          <ClassAttendancePanel rows={data.class_attendance.map((row) => ({ ...row, percent: attendanceRate(row) }))}
            onViewAll={() => onNavigate(attendancePage)} />
          <LowAttendanceAlert students={data.low_attendance.map((row) => ({ ...row, className: row.class_name, daysMissed: row.days_missed }))}
            onReview={() => onNavigate(attendancePage)} />
        </>}
      </div>
      {isStudent && <section className={panelClass + ' space-y-3'}>
        <PageHeading title="Recent marks">
          <button type="button" className={secondaryClass} onClick={() => onNavigate('grades')}>View marksheets</button>
        </PageHeading>
        <Feedback error={grades.error || fees.error} loading={grades.loading || fees.loading} />
        {grades.data?.length === 0 && <p className="text-sm text-slate-500">No marks are available yet.</p>}
        {grades.data?.slice(0, 5).map((grade) => <div key={grade.exam_id ? 'exam-' + grade.id : 'legacy-' + grade.id} className="flex justify-between gap-3 border-t border-slate-100 py-2 text-sm">
          <span>{grade.assignment_name}</span><span>{grade.score} / {grade.max_score}</span>
        </div>)}
      </section>}
    </>}
  </div>;
}

export default Dashboard;
