import React from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';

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
