import type { ReactNode } from 'react';

interface StatCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: string;
  trendUp?: boolean;
  onClick?: () => void;
}

export function StatCard({ title, value, icon, trend, trendUp, onClick }: StatCardProps) {
  return (
    <div 
      onClick={onClick}
      className={`bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 shadow-sm hover:border-primary/50 hover:shadow-primary/10 transition-all duration-300 ${onClick ? 'cursor-pointer active:scale-98' : ''}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-xs md:text-sm font-bold text-slate-500 dark:text-slate-400 mb-1.5 leading-snug">
            {title}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              {value}
            </h3>
            {trend && (
              <span className={`text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 uppercase tracking-widest border ${
                trendUp 
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/20 dark:text-emerald-400 dark:border-emerald-900/30' 
                  : 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/20 dark:text-rose-400 dark:border-rose-900/30'
              }`}>
                {trend}
              </span>
            )}
          </div>
        </div>
        <div className="p-3.5 bg-primary/10 rounded-xl text-primary shadow-inner shrink-0 mt-0.5">
          {icon}
        </div>
      </div>
    </div>
  );
}
