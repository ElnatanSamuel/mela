import React from "react";

export default function HotelDetailLoading() {
  return (
    <div className="min-h-screen bg-background pb-20 animate-pulse">
      {/* Banner Skeleton */}
      <div className="relative h-64 md:h-80 w-full bg-muted border-b border-border overflow-hidden">
        <div className="relative h-full max-w-full mx-auto px-8 flex flex-col justify-between py-8">
          <div className="flex items-center justify-between">
            <div className="w-10 h-10 bg-card border border-border rounded-xl" />
          </div>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="flex items-center gap-6">
              <div className="w-24 h-24 md:w-32 md:h-32 bg-card border border-border rounded-[20px] shrink-0" />
              <div className="space-y-3">
                <div className="h-9 w-56 bg-card/80 rounded-xl" />
                <div className="flex flex-wrap items-center gap-4">
                  <div className="h-4 w-28 bg-card/60 rounded-lg" />
                  <div className="h-4 w-24 bg-card/60 rounded-lg" />
                  <div className="h-4 w-24 bg-card/60 rounded-lg" />
                </div>
              </div>
            </div>
            <div className="h-10 w-28 bg-primary/40 rounded-xl" />
          </div>
        </div>
      </div>

      {/* Content Skeleton */}
      <div className="px-8 pt-12 space-y-12">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="bg-card border border-border p-8 rounded-2xl space-y-3"
            >
              <div className="h-3 w-24 bg-muted rounded" />
              <div className="h-8 w-28 bg-muted rounded-lg" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div
              key={i}
              className="bg-card border border-border rounded-2xl p-8 space-y-6"
            >
              <div className="h-5 w-40 bg-muted rounded" />
              <div className="space-y-4">
                {[1, 2, 3, 4].map((j) => (
                  <div key={j} className="h-10 w-full bg-muted/60 rounded-xl" />
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
