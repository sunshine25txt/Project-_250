import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

const TONE_STYLES = {
  blue: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  rose: 'bg-rose-50 text-rose-500',
  violet: 'bg-violet-50 text-violet-600',
  sky: 'bg-sky-50 text-sky-600',
  amber: 'bg-amber-50 text-amber-500',
  indigo: 'bg-purple-50 text-purple-600',
  teal: 'bg-teal-50 text-teal-600',
};

export const KpiCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'blue',
  change,
  trend,
}) => (
  <div className="group relative flex flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_24px_rgba(0,0,0,0.06)]">
    <div className="flex items-start justify-between gap-3">
      <div className="min-w-0">
        <p className="text-[11px] font-bold tracking-wider text-slate-400 uppercase">
          {title}
        </p>
        <p className="mt-2 text-2xl font-black tracking-tight text-slate-800 sm:text-[28px]">
          {value}
        </p>
        {subtitle && (
          <p className="mt-1 text-xs font-medium text-slate-500">
            {subtitle}
          </p>
        )}
      </div>
      <div
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform duration-200 group-hover:scale-105 ${TONE_STYLES[tone] || TONE_STYLES.blue}`}
      >
        {Icon && <Icon className="h-5 w-5" strokeWidth={2.2} />}
      </div>
    </div>
    {change && (
      <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold">
        <span
          className={`inline-flex items-center gap-1 ${
            trend === 'down' ? 'text-rose-500' : 'text-emerald-600'
          }`}
        >
          {trend === 'down' ? (
            <TrendingDown className="h-3.5 w-3.5 stroke-[2.5]" />
          ) : (
            <TrendingUp className="h-3.5 w-3.5 stroke-[2.5]" />
          )}
          {change}
        </span>
        <span className="font-normal text-slate-400">vs last month</span>
      </div>
    )}
  </div>
);

const WeeklyChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-slate-100 bg-white/95 p-3 text-xs shadow-xl backdrop-blur-sm">
      <p className="mb-2 font-bold text-slate-800">{label}</p>
      <div className="space-y-1">
        {payload.map((item) => (
          <div key={item.dataKey} className="flex items-center justify-between gap-4 text-slate-600">
            <span className="flex items-center gap-1.5 font-medium">
              <span className="h-2 w-2 rounded-full" style={{ background: item.color }} />
              {item.name}:
            </span>
            <span className="font-bold text-slate-900">{item.value.toLocaleString()}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const WeeklyAttendanceChart = ({ data, onViewAll }) => (
  <section className="flex h-full flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] lg:p-6">
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <h3 className="text-base font-bold text-slate-800">Weekly Attendance Trend</h3>
        <p className="mt-0.5 text-xs text-slate-400">Student attendance breakdown by day</p>
      </div>
      <button
        type="button"
        onClick={onViewAll}
        className="group inline-flex items-center gap-1 text-xs font-semibold text-black transition hover:text-slate-700"
      >
        <span>View all</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>

    <div className="h-[250px] w-full sm:h-[270px]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} barGap={3} barCategoryGap="24%">
          <CartesianGrid vertical={false} stroke="#f1f5f9" strokeDasharray="3 3" />
          <XAxis
            dataKey="day"
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#64748b', fontSize: 12, fontWeight: 500 }}
            dy={8}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fill: '#94a3b8', fontSize: 11 }}
            width={38}
          />
          <Tooltip content={<WeeklyChartTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.04)' }} />
          <Bar dataKey="present" name="Present" fill="#6366f1" radius={[4, 4, 0, 0]} maxBarSize={16} />
          <Bar dataKey="absent" name="Absent" fill="#fb7185" radius={[4, 4, 0, 0]} maxBarSize={16} />
          <Bar dataKey="late" name="Late" fill="#fbbf24" radius={[4, 4, 0, 0]} maxBarSize={16} />
        </BarChart>
      </ResponsiveContainer>
    </div>

    <div className="mt-4 flex flex-wrap items-center justify-center gap-6 border-t border-slate-50 pt-3 text-xs font-semibold text-slate-500">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#6366f1]" />
        <span>Present</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#fb7185]" />
        <span>Absent</span>
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full bg-[#fbbf24]" />
        <span>Late</span>
      </span>
    </div>
  </section>
);

const DistributionTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  return (
    <div className="rounded-xl border border-slate-100 bg-white/95 px-3 py-2 text-xs font-semibold text-slate-800 shadow-xl backdrop-blur-sm">
      <span className="inline-block h-2 w-2 rounded-full mr-1.5" style={{ background: item.payload?.color }} />
      <span>{item.name}: </span>
      <span className="text-violet-600">{item.value?.toLocaleString()}</span>
    </div>
  );
};

export const TodayDistributionChart = ({ data, dateLabel }) => {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <section className="flex h-full flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] lg:p-6">
      <div className="mb-2">
        <h3 className="text-base font-bold text-slate-800">Attendance Distribution</h3>
        <p className="mt-0.5 text-xs text-slate-400">{dateLabel}</p>
      </div>

      <div className="my-auto flex flex-col items-center gap-5 sm:flex-row lg:gap-6">
        <div className="relative h-[200px] w-full max-w-[210px] shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={58}
                outerRadius={84}
                paddingAngle={4}
                stroke="none"
                cornerRadius={4}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip content={<DistributionTooltip />} />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-[10px] font-bold tracking-wider text-slate-400 uppercase">Total</span>
            <span className="text-xl font-black text-slate-800">{total.toLocaleString()}</span>
          </div>
        </div>

        <div className="w-full space-y-2.5">
          {data.map((item) => {
            const pct = total ? ((item.value / total) * 100).toFixed(1) : '0.0';
            return (
              <div
                key={item.name}
                className="flex items-center justify-between rounded-xl bg-slate-50/60 px-3 py-2 text-xs transition hover:bg-slate-50"
              >
                <div className="flex items-center gap-2 font-medium text-slate-700">
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: item.color }} />
                  <span>{item.name}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-900">{item.value.toLocaleString()}</span>
                  <span className="w-11 text-right text-[11px] font-semibold text-slate-400">{pct}%</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};

const getBarColor = (percent) => {
  if (percent >= 90) return 'bg-emerald-500';
  if (percent >= 75) return 'bg-violet-600';
  return 'bg-rose-500';
};

const getTextColor = (percent) => {
  if (percent >= 90) return 'text-emerald-600';
  if (percent >= 75) return 'text-violet-600';
  return 'text-rose-600';
};

export const ClassAttendancePanel = ({ rows, onViewAll }) => (
  <section className="flex h-full flex-col justify-between rounded-2xl border border-slate-100 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] lg:p-6">
    <div className="mb-5 flex items-start justify-between gap-3">
      <div>
        <h3 className="text-base font-bold text-slate-800">Class-wise Attendance</h3>
        <p className="mt-0.5 text-xs text-slate-400">Selected date</p>
      </div>
      <button
        type="button"
        onClick={onViewAll}
        className="group inline-flex items-center gap-1 text-xs font-semibold text-black transition hover:text-slate-700"
      >
        <span>Full report</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>

    <div className="space-y-3.5">
      {rows.length === 0 && <p className="text-sm text-slate-500">No class attendance recorded for this date.</p>}
      {rows.map((row) => (
        <div key={row.id} className="group">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">{row.name}</span>
            <div className="flex items-center gap-1.5">
              <span className={`font-bold ${getTextColor(row.percent)}`}>
                {row.percent}%
              </span>
              {row.total > 0 && (
                <span className="text-[11px] font-medium text-slate-400">
                  ({row.present}/{row.total})
                </span>
              )}
            </div>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full rounded-full transition-all duration-500 ${getBarColor(row.percent)}`}
              style={{ width: `${row.percent}%` }}
            />
          </div>
        </div>
      ))}
    </div>
  </section>
);

export const LowAttendanceAlert = ({ students, onReview }) => (
  <section className="flex h-full flex-col justify-between rounded-2xl border border-rose-100/80 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] lg:p-6">
    <div>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-800">Low Attendance Alert</h3>
          <p className="mt-0.5 text-xs text-slate-400">Students below 75% over the last seven days</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600">
          <AlertTriangle className="h-3.5 w-3.5 stroke-[2.5]" />
          {students.length} students
        </span>
      </div>

      <div className="space-y-2.5">
        {students.length === 0 && <p className="text-sm text-slate-500">No students below the threshold.</p>}
        {students.map((student) => (
          <div
            key={student.id + student.className}
            className="flex items-center justify-between rounded-xl border border-slate-100/80 bg-slate-50/60 px-3 py-2 transition hover:bg-slate-50"
          >
            <div className="min-w-0 pr-2">
              <p className="truncate text-xs font-bold text-slate-800">{student.name}</p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                {student.className} · {student.daysMissed} days missed
              </p>
            </div>
            <span className="shrink-0 rounded-lg bg-rose-50 px-2 py-1 text-xs font-black text-rose-600">
              {student.rate}%
            </span>
          </div>
        ))}
      </div>
    </div>

    <button
      type="button"
      onClick={onReview}
      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B0B0F] py-2.5 text-xs font-bold text-white shadow-md shadow-black/20 transition-all hover:bg-[#24242B] active:scale-[0.99]"
    >
      <span>Review absentees</span>
      <ChevronRight className="h-4 w-4" />
    </button>
  </section>
);

