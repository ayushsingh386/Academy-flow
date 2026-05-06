import React from 'react';

// ── Primitive shimmer block ─────────────────────────────────────────────
interface SkeletonProps {
  className?: string;
  style?: React.CSSProperties;
}
export const Skeleton: React.FC<SkeletonProps> = ({ className = '', style }) => (
  <div className={`skeleton ${className}`} style={style} />
);

// ── Stat card shimmer ───────────────────────────────────────────────────
export const SkeletonStat: React.FC = () => (
  <div className="p-6 bg-white rounded-2xl border border-slate-100 shadow-sm flex items-start gap-4">
    <Skeleton className="w-11 h-11 rounded-2xl shrink-0" />
    <div className="flex-1 space-y-2 pt-1">
      <Skeleton className="h-6 w-24" />
      <Skeleton className="h-3 w-20" />
    </div>
  </div>
);

// ── Table row shimmers ──────────────────────────────────────────────────
interface SkeletonTableProps {
  rows?: number;
  cols?: number;
}
export const SkeletonTable: React.FC<SkeletonTableProps> = ({ rows = 5, cols = 5 }) => (
  <div className="w-full">
    {/* Header row */}
    <div className="flex gap-4 px-6 py-4 border-b border-slate-100 bg-slate-50/50">
      {Array.from({ length: cols }).map((_, i) => (
        <Skeleton key={i} className="h-3 flex-1" />
      ))}
    </div>
    {/* Data rows */}
    {Array.from({ length: rows }).map((_, r) => (
      <div key={r} className="flex items-center gap-4 px-6 py-4 border-b border-slate-50">
        <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
        {Array.from({ length: cols - 1 }).map((_, c) => (
          <Skeleton key={c} className={`h-4 flex-1 ${c === 0 ? 'max-w-[140px]' : ''}`} />
        ))}
      </div>
    ))}
  </div>
);

// ── Card grid shimmers ──────────────────────────────────────────────────
interface SkeletonCardGridProps {
  count?: number;
  className?: string;
}
export const SkeletonCardGrid: React.FC<SkeletonCardGridProps> = ({ count = 4, className = '' }) => (
  <div className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 ${className}`}>
    {Array.from({ length: count }).map((_, i) => (
      <SkeletonStat key={i} />
    ))}
  </div>
);

// ── Mobile card shimmer ─────────────────────────────────────────────────
export const SkeletonMobileCard: React.FC = () => (
  <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-4 flex items-center gap-3">
    <Skeleton className="w-10 h-10 rounded-xl shrink-0" />
    <div className="flex-1 space-y-2">
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-3 w-20" />
    </div>
    <Skeleton className="h-6 w-16 rounded-full" />
  </div>
);

// ── Chart area shimmer ──────────────────────────────────────────────────
export const SkeletonChart: React.FC<{ height?: number }> = ({ height = 300 }) => (
  <div className="w-full space-y-3">
    <div className="flex items-end gap-2 px-4" style={{ height }}>
      {[60, 80, 45, 90, 70, 55, 85, 65, 75, 50, 95, 60].map((h, i) => (
        <div key={i} className="flex-1 flex items-end">
          <Skeleton className="w-full rounded-t-lg" style={{ height: `${h}%` }} />
        </div>
      ))}
    </div>
    <div className="flex gap-2 px-4">
      {Array.from({ length: 12 }).map((_, i) => (
        <Skeleton key={i} className="h-3 flex-1" />
      ))}
    </div>
  </div>
);
