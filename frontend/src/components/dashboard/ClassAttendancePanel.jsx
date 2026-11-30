import React from 'react';
import { ArrowRight } from 'lucide-react';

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
        <p className="mt-0.5 text-xs text-slate-400">Today&apos;s summary</p>
      </div>
      <button
        type="button"
        onClick={onViewAll}
        className="group inline-flex items-center gap-1 text-xs font-semibold text-violet-600 transition hover:text-violet-700"
      >
        <span>Full report</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </button>
    </div>

    <div className="space-y-3.5">
      {rows.map((row) => (
        <div key={row.id} className="group">
          <div className="mb-1.5 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-700">{row.name}</span>
            <div className="flex items-center gap-1.5">
              <span className={`font-bold ${getTextColor(row.percent)}`}>
                {row.percent}%
              </span>
              {row.present && row.total && (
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
