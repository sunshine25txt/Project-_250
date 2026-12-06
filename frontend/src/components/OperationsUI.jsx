import React from 'react';

export const inputClass = 'w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-100 disabled:bg-slate-100';
export const primaryClass = 'rounded-lg bg-[#0B0B0F] px-4 py-2 text-sm font-semibold text-white hover:bg-[#24242B] disabled:cursor-not-allowed disabled:opacity-50';
export const secondaryClass = 'rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50';
export const panelClass = 'rounded-2xl border border-slate-200 bg-white p-5';
export const classLabel = (row) => [row.name, row.section].filter(Boolean).join(' · ');
export const statusLabel = (status) => status ? status[0].toUpperCase() + status.slice(1) : 'Unrecorded';
export const attendanceStatuses = ['present', 'absent', 'late', 'excused'];

export function PageHeading({ title, children }) {
  return <div className="flex flex-wrap items-center justify-between gap-3">
    <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
    {children}
  </div>;
}

export function Field({ label, children }) {
  return <label className="grid min-w-0 gap-1.5 text-sm font-semibold text-slate-700">
    <span>{label}</span>{children}
  </label>;
}

export function Feedback({ error, success, loading }) {
  if (error) return <p role="alert" className="rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>;
  if (success) return <p role="status" className="rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{success}</p>;
  if (loading) return <p role="status" className="py-3 text-sm text-slate-500">Loading…</p>;
  return null;
}

export function RecordsTable({ columns, children, empty, hasRows }) {
  if (!hasRows) return <p className={panelClass + ' text-sm text-slate-500'}>{empty}</p>;
  return <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
    <table className="w-full text-left text-sm text-slate-700">
      <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
        <tr>{columns.map((title) => <th scope="col" className="px-4 py-3 font-semibold" key={title}>{title}</th>)}</tr>
      </thead>
      <tbody className="divide-y divide-slate-100 [&_td]:px-4 [&_td]:py-3">{children}</tbody>
    </table>
  </div>;
}

export function DecisionButtons({ disabled, onDecision }) {
  return <div className="flex flex-wrap gap-2">
    <button type="button" className={primaryClass} disabled={disabled} onClick={() => onDecision('approved')}>Approve</button>
    <button type="button" className={secondaryClass} disabled={disabled} onClick={() => onDecision('rejected')}>Reject</button>
  </div>;
}

export function AttendanceSelect({ value, onChange, excluded, required, disabled, label }) {
  return <select className={inputClass} aria-label={label} value={value} onChange={(event) => onChange(event.target.value)} required={required} disabled={disabled}>
    <option value="">Choose status</option>
    {attendanceStatuses.filter((status) => status !== excluded).map((status) =>
      <option key={status} value={status}>{statusLabel(status)}</option>
    )}
  </select>;
}
