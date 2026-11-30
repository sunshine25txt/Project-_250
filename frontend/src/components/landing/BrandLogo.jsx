import React from 'react';
import { School } from 'lucide-react';

export const BrandLogo = ({ onClick, inverted = false }) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-2.5 group"
    aria-label="Academiq home"
  >
    <span
      className={`w-9 h-9 rounded-xl flex items-center justify-center text-white shadow-sm ${
        inverted ? 'bg-blue-500' : 'bg-blue-600 shadow-blue-600/20'
      }`}
    >
      <School className="w-5 h-5" />
    </span>
    <span
      className={`text-[1.15rem] font-bold tracking-tight ${
        inverted ? 'text-white' : 'text-slate-900'
      }`}
    >
      Academiq
    </span>
  </button>
);
