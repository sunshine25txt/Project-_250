import React from 'react';
import { AlertTriangle, ChevronRight } from 'lucide-react';

export const LowAttendanceAlert = ({ students, onReview }) => (
  <section className="flex h-full flex-col justify-between rounded-2xl border border-rose-100/80 bg-white p-5 shadow-[0_2px_12px_rgba(0,0,0,0.03)] lg:p-6">
    <div>
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-800">Low Attendance Alert</h3>
          <p className="mt-0.5 text-xs text-slate-400">Students below 75% attendance</p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-600">
          <AlertTriangle className="h-3.5 w-3.5 stroke-[2.5]" />
          {students.length} students
        </span>
      </div>

      <div className="space-y-2.5">
        {students.map((student) => (
          <div
            key={student.id}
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
      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 py-2.5 text-xs font-bold text-white shadow-md shadow-violet-600/20 transition-all hover:bg-violet-700 active:scale-[0.99]"
    >
      <span>Review absentees</span>
      <ChevronRight className="h-4 w-4" />
    </button>
  </section>
);
