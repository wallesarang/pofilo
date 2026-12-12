import React from 'react';

export function SkeletonText({ className = 'h-4 w-full', rounded = 'rounded' }) {
  return (
    <div className={`skeleton-editorial ${rounded} ${className}`} />
  );
}

export function SkeletonCard({ className = '' }) {
  return (
    <div className={`p-6 border border-[#E0DDD7] rounded-xl bg-white space-y-4 ${className}`}>
      <div className="flex items-center justify-between">
        <SkeletonText className="h-3 w-24" />
        <SkeletonText className="h-6 w-6 rounded" />
      </div>
      <SkeletonText className="h-8 w-32" />
      <SkeletonText className="h-3 w-40" />
    </div>
  );
}

export function SkeletonTableRow({ cols = 5 }) {
  return (
    <tr className="border-b border-[#E0DDD7]">
      {Array.from({ length: cols }).map((_, i) => (
        <td key={i} className="py-4 px-4">
          <SkeletonText className={`h-3 ${i === 0 ? 'w-20' : i === 1 ? 'w-36' : 'w-24'}`} />
        </td>
      ))}
    </tr>
  );
}
