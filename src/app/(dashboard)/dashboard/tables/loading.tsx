import React from "react";

export default function Loading() {
  return (
    <div className="space-y-8 animate-pulse">
      <div>
        <div className="h-7 w-48 bg-muted rounded-[6px]" />
        <div className="h-3.5 w-72 bg-muted/60 rounded-[6px] mt-2" />
      </div>

      <div className="bg-card border border-border rounded-[6px] p-6 h-36 flex justify-between items-center">
        <div className="space-y-2.5">
          <div className="h-3.5 w-32 bg-muted rounded" />
          <div className="h-7 w-48 bg-muted rounded-[6px]" />
          <div className="h-3.5 w-60 bg-muted/60 rounded" />
        </div>
        <div className="flex gap-2">
          <div className="h-10 w-40 bg-muted/60 rounded-[4px]" />
          <div className="h-10 w-16 bg-muted rounded-[4px]" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="bg-card border border-border rounded-[6px] p-6 h-64 space-y-6">
            <div className="flex justify-between items-start">
              <div className="w-12 h-12 bg-muted/60 rounded-[6px]" />
              <div className="w-8 h-8 bg-muted/60 rounded-[4px]" />
            </div>
            <div className="space-y-2.5">
              <div className="h-3 w-20 bg-muted/60 rounded" />
              <div className="h-7 w-32 bg-muted rounded-[6px]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="h-9 bg-muted/60 rounded-[4px]" />
              <div className="h-9 bg-muted/60 rounded-[4px]" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
