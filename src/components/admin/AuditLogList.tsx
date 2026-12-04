"use client";

import React, { useState, useEffect, useMemo } from "react";
import { 
  Building2,
  ChevronDown,
  ChevronUp,
  Activity,
  Calendar,
  Hash,
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatDistanceToNow } from "date-fns";
import {
  AdminPill,
  AdminTableCard,
  AdminTableToolbar,
  AdminTableFooter,
  AdminTh,
  TABLE_HEAD_ROW,
  TABLE_TR,
  TABLE_TD,
} from "@/components/admin/AdminTable";

export function AuditLogList({ initialLogs, hotels }: { initialLogs: any[], hotels: any[] }) {
  const [logs, setLogs] = useState(initialLogs);
  const [search, setSearch] = useState("");
  const [filterHotel, setFilterHotel] = useState("all");
  const [expandedLog, setExpandedLog] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  // 1. Real-time Subscription
  useEffect(() => {
    const channel = supabase
      .channel('audit_logs_realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'audit_logs' },
        async (payload) => {
          // Fetch the hotel name for the new log
          const hotel = hotels.find(h => h.id === payload.new.hotel_id);
          const newLog = {
            ...payload.new,
            hotelName: hotel?.name || "Unknown",
            hotelSlug: hotel?.slug || "unknown",
            createdAt: new Date(payload.new.created_at).toISOString(),
          };
          
          setLogs((prev) => [newLog, ...prev].slice(0, 50));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [hotels]);

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const matchesSearch = log.action.toLowerCase().includes(search.toLowerCase()) || 
                           log.entityType.toLowerCase().includes(search.toLowerCase());
      const matchesHotel = filterHotel === "all" || log.hotelId === filterHotel;
      return matchesSearch && matchesHotel;
    });
  }, [logs, search, filterHotel]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedLogs = filteredLogs.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <AdminTableCard>
      <AdminTableToolbar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        placeholder="Search logs, hotels, actions..."
        rightText={`${paginatedLogs.length} on this page`}
        filters={
          <select
            value={filterHotel}
            onChange={(e) => { setFilterHotel(e.target.value); setPage(1); }}
            className="bg-background border border-border rounded-md px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
          >
            <option value="all">Hotel: All</option>
            {hotels.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        }
      />

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className={TABLE_HEAD_ROW}>
              <AdminTh icon={<Calendar className="w-3.5 h-3.5" />}>Date</AdminTh>
              <AdminTh icon={<Building2 className="w-3.5 h-3.5" />}>Hotel</AdminTh>
              <AdminTh icon={<Activity className="w-3.5 h-3.5" />}>Action</AdminTh>
              <AdminTh icon={<Hash className="w-3.5 h-3.5" />}>Entity</AdminTh>
              <AdminTh align="right">Details</AdminTh>
            </tr>
          </thead>
          <tbody>
            {paginatedLogs.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-12 text-center">
                  <Activity className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-xs font-medium text-muted-foreground">No logs found</p>
                </td>
              </tr>
            ) : (
              paginatedLogs.map((log) => (
                <React.Fragment key={log.id}>
                  <tr
                    className={`${TABLE_TR} cursor-pointer`}
                    onClick={() => setExpandedLog(expandedLog === log.id ? null : log.id)}
                  >
                    <td className={TABLE_TD}>
                      <p className="text-sm text-foreground">
                        {new Date(log.createdAt).toLocaleTimeString()}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {formatDistanceToNow(new Date(log.createdAt), { addSuffix: true })}
                      </p>
                    </td>
                    <td className={TABLE_TD}>
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-muted rounded-md flex items-center justify-center border border-border shrink-0">
                          <Building2 className="w-3.5 h-3.5 text-muted-foreground" />
                        </div>
                        <div>
                          <p className="text-sm font-medium text-foreground">{log.hotelName}</p>
                          <p className="text-xs text-muted-foreground">/{log.hotelSlug}</p>
                        </div>
                      </div>
                    </td>
                    <td className={TABLE_TD}>
                      <AdminPill variant="neutral">
                        {log.action.replaceAll("_", " ")}
                      </AdminPill>
                    </td>
                    <td className={`${TABLE_TD} text-muted-foreground`}>
                      {log.entityType}
                    </td>
                    <td className={`${TABLE_TD} text-right`}>
                      <button type="button" className="p-1.5 text-muted-foreground hover:text-foreground">
                        {expandedLog === log.id ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>

                  {expandedLog === log.id && (
                    <tr>
                      <td colSpan={5} className="px-5 py-4 bg-muted/40 border-b border-border">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium text-muted-foreground">Before</p>
                            <pre className="p-3 bg-card border border-border rounded-md text-xs font-mono text-muted-foreground overflow-x-auto">
                              {JSON.stringify(log.oldData, null, 2) || "null"}
                            </pre>
                          </div>
                          <div className="space-y-1.5">
                            <p className="text-xs font-medium text-green-600">After</p>
                            <pre className="p-3 bg-card border border-border rounded-md text-xs font-mono text-foreground overflow-x-auto">
                              {JSON.stringify(log.newData, null, 2)}
                            </pre>
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminTableFooter
        shown={paginatedLogs.length}
        total={filteredLogs.length}
        label="results"
        page={safePage}
        pageSize={pageSize}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
      />
    </AdminTableCard>
  );
}
