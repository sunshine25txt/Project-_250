import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight } from 'lucide-react';

const ChartTooltip = ({ active, payload, label }) => {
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
        className="group inline-flex items-center gap-1 text-xs font-semibold text-violet-600 transition hover:text-violet-700"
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
          <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(99, 102, 241, 0.04)' }} />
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
