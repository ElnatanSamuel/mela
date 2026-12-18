import React from "react";

export default function MenuManagerSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="h-7 w-36 bg-muted rounded-lg" />
          <div className="h-4 w-64 bg-muted rounded-lg" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-9 w-24 bg-muted rounded-lg" />
          <div className="h-9 w-24 bg-muted rounded-lg" />
          <div className="h-9 w-28 bg-muted rounded-lg" />
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-card border border-border rounded-xl p-4 space-y-2">
            <div className="h-3 w-20 bg-muted rounded" />
            <div className="h-6 w-12 bg-muted rounded" />
          </div>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="bg-card border border-border rounded-xl p-3 space-y-3">
        <div className="flex flex-wrap gap-3">
          <div className="h-9 flex-1 min-w-[200px] bg-muted rounded-lg" />
          <div className="h-9 w-40 bg-muted rounded-lg" />
          <div className="h-9 w-20 bg-muted rounded-lg" />
        </div>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-7 w-24 bg-muted rounded-lg" />
          ))}
        </div>
      </div>

      {/* Dish Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {[1, 2, 3, 4, 5, 6].map((i) => (
          <div key={i} className="bg-card border border-border rounded-xl overflow-hidden">
            <div className="w-full h-40 bg-muted" />
            <div className="p-4 space-y-3">
              <div className="flex justify-between gap-2">
                <div className="h-5 w-2/3 bg-muted rounded" />
                <div className="h-5 w-16 bg-muted rounded" />
              </div>
              <div className="h-4 w-full bg-muted rounded" />
              <div className="flex justify-between items-center pt-2 border-t border-border">
                <div className="h-7 w-20 bg-muted rounded-md" />
                <div className="h-7 w-16 bg-muted rounded-md" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
