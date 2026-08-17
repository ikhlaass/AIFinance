import React from "react";

export const Skeleton = ({ className = "" }) => (
  <div className={`skeleton-block ${className}`} />
);

export const SkeletonStatRow = ({ count = 4 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-5">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="surface-card px-4 py-4 md:px-5 md:py-4 space-y-3">
        <Skeleton className="w-10 h-10 rounded-xl mx-auto" />
        <Skeleton className="h-2.5 w-2/3 mx-auto" />
        <Skeleton className="h-4 w-4/5 mx-auto" />
      </div>
    ))}
  </div>
);

export const SkeletonRows = ({ count = 4 }) => (
  <div className="space-y-3">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="surface-card flex items-center gap-4 p-4">
        <Skeleton className="w-10 h-10 rounded-full shrink-0" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-2/5" />
          <Skeleton className="h-2.5 w-1/4" />
        </div>
        <Skeleton className="h-4 w-20" />
      </div>
    ))}
  </div>
);

export default Skeleton;
