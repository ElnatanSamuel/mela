import React from "react";

export default function Loading() {
  return (
    <div className="space-y-8 animate-pulse">
      <section>
        <div className="flex justify-between items-end mb-6">
          <div className="space-y-2">
            <div className="h-7 w-40 bg-muted rounded-[6px]" />
            <div className="h-3.5 w-56 bg-muted/60 rounded-[6px]" />
          </div>
          <div className="h-7 w-24 bg-muted rounded-[6px]" />
        </div>

        <div className="bg-card border border-border rounded-[6px] p-6 h-56">
          <div className="h-3.5 w-32 bg-muted rounded mb-6" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-28 bg-muted/60 rounded-[6px]" />
            ))}
          </div>
        </div>
      </section>

      <section className="pt-8 border-t border-border">
        <div className="h-6 w-40 bg-muted rounded-[6px] mb-6" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 bg-card border border-border rounded-[6px]" />
          ))}
        </div>
      </section>
    </div>
  );
}
