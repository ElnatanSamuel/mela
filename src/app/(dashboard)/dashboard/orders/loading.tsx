import React from "react";

export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div>
        <div className="h-7 w-48 bg-muted rounded-[6px]" />
        <div className="h-3.5 w-64 bg-muted/60 rounded-[6px] mt-2" />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
          <div key={i} className="bg-card border border-border rounded-[6px] p-5 h-60 space-y-5">
            <div className="flex justify-between items-start">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 bg-muted rounded-[6px]" />
                <div className="space-y-1.5">
                  <div className="h-3 w-16 bg-muted rounded" />
                  <div className="h-3.5 w-20 bg-muted rounded" />
                </div>
              </div>
              <div className="h-5 w-16 bg-muted rounded-[4px]" />
            </div>
            <div className="space-y-2.5">
              <div className="h-3 w-24 bg-muted/60 rounded" />
              <div className="h-10 w-full bg-muted/60 rounded-[4px]" />
            </div>
            <div className="h-9 w-full bg-muted rounded-[4px]" />
          </div>
        ))}
      </div>
    </div>
  );
}
