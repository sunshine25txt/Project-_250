import React from 'react';

export const Badge = ({ children, variant = 'default', className = '' }) => {
  const variants = {
    default: 'bg-slate-100 text-slate-700 border-slate-200',
    admin: 'bg-purple-50 text-purple-700 border-purple-200 ring-1 ring-purple-600/20',
    teacher: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-600/20',
    student: 'bg-blue-50 text-blue-700 border-blue-200 ring-1 ring-blue-600/20',
    present: 'bg-emerald-100 text-emerald-800 border-emerald-300',
    absent: 'bg-rose-100 text-rose-800 border-rose-300',
    late: 'bg-amber-100 text-amber-800 border-amber-300',
    excused: 'bg-sky-100 text-sky-800 border-sky-300',
  };

  const currentVariant = variants[variant] || variants.default;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider border ${currentVariant} ${className}`}
    >
      {children}
    </span>
  );
};
