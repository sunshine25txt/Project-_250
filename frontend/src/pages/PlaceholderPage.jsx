import React from 'react';
import { Construction } from 'lucide-react';

export const PlaceholderPage = ({ title, description }) => (
  <div className="flex min-h-[50vh] items-center justify-center">
    <div className="max-w-md rounded-3xl border border-slate-100 bg-white p-8 text-center shadow-[0_8px_24px_rgba(15,23,42,0.04)]">
      <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
        <Construction className="h-7 w-7" />
      </div>
      <h2 className="text-xl font-extrabold text-slate-800">{title}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-500">
        {description || 'This module is part of the EduManage ERP workspace and will be connected to live school data next.'}
      </p>
    </div>
  </div>
);
