import React from 'react';

export const StatCard = ({ title, value, icon: Icon, change, trend = 'neutral', color = 'brand' }) => {
  const colorSchemes = {
    brand: {
      bg: 'bg-brand-50 text-brand-600',
      border: 'hover:border-brand-300',
    },
    emerald: {
      bg: 'bg-emerald-50 text-emerald-600',
      border: 'hover:border-emerald-300',
    },
    blue: {
      bg: 'bg-blue-50 text-blue-600',
      border: 'hover:border-blue-300',
    },
    amber: {
      bg: 'bg-amber-50 text-amber-600',
      border: 'hover:border-amber-300',
    },
  };

  const scheme = colorSchemes[color] || colorSchemes.brand;

  return (
    <div className={`p-6 rounded-2xl bg-white border border-slate-100 shadow-sm transition-all duration-200 hover:shadow-md ${scheme.border}`}>
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-slate-500 mb-1">{title}</p>
          <h4 className="text-2xl font-bold tracking-tight text-slate-900">{value}</h4>
        </div>
        <div className={`p-3 rounded-xl ${scheme.bg}`}>
          {Icon && <Icon className="w-6 h-6" />}
        </div>
      </div>
      {change && (
        <div className="mt-4 flex items-center text-xs font-medium text-slate-500">
          <span className={`mr-1.5 ${trend === 'up' ? 'text-emerald-600 font-semibold' : 'text-slate-600'}`}>
            {change}
          </span>
          <span>vs last month</span>
        </div>
      )}
    </div>
  );
};
