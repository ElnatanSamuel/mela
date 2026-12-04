import React from "react";
import { db } from "@/db";
import { sql } from "drizzle-orm";

export const dynamic = 'force-dynamic';
import {
  Activity,
  Database,
  Cpu,
  ShieldCheck,
  Zap,
  HardDrive,
  Network,
} from "lucide-react";
import {
  AdminPill,
  AdminTableCard,
  AdminTh,
  TABLE_HEAD_ROW,
  TABLE_TR,
  TABLE_TD,
} from "@/components/admin/AdminTable";

export default async function SystemHealthPage() {
  const start = Date.now();
  await db.execute(sql`SELECT 1`);
  const dbLatency = Date.now() - start;

  let dbStats: any[] = [];
  try {
    dbStats = await db.execute(sql`
      SELECT 
        relname as table_name, 
        n_live_tup as row_count,
        pg_size_pretty(pg_total_relation_size(relid)) as total_size
      FROM pg_stat_user_tables 
      ORDER BY n_live_tup DESC
    `);
  } catch (e) {
    console.error("Failed to fetch DB stats:", e);
  }

  const hasSupabase = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);

  const services = [
    {
      name: "PostgreSQL Database",
      status: "Operational",
      variant: "green" as const,
      icon: Database,
      detail: `${dbLatency}ms latency`,
    },
    {
      name: "Supabase Auth",
      status: hasSupabase ? "Configured" : "Missing",
      variant: hasSupabase ? ("blue" as const) : ("red" as const),
      icon: ShieldCheck,
      detail: hasSupabase ? "Env configured" : "URL missing",
    },
    {
      name: "Supabase Storage",
      status: hasSupabase ? "Configured" : "Missing",
      variant: hasSupabase ? ("blue" as const) : ("red" as const),
      icon: HardDrive,
      detail: hasSupabase ? "Env configured" : "URL missing",
    },
    {
      name: "App Runtime",
      status: "Running",
      variant: "green" as const,
      icon: Zap,
      detail: "Node / Next.js",
    },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          System Health
        </h2>
        <p className="text-muted-foreground text-xs mt-0.5">
          Database latency, service configuration, and table sizes
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {services.map((service) => (
          <div
            key={service.name}
            className="bg-card border border-border rounded-xl p-5 shadow-xs"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-muted rounded-lg">
                <service.icon className="w-4 h-4 text-foreground" />
              </div>
              <AdminPill variant={service.variant}>{service.status}</AdminPill>
            </div>
            <p className="text-sm font-semibold text-foreground">
              {service.name}
            </p>
            <p className="text-xs text-muted-foreground mt-0.5">
              {service.detail}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-card border border-border p-5 rounded-xl shadow-xs space-y-5">
            <h3 className="text-sm font-semibold text-foreground">
              Resources
            </h3>

            <div className="space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Cpu className="w-3.5 h-3.5" />
                    DB Latency
                  </span>
                  <span className="font-semibold text-foreground tabular-nums">
                    {dbLatency}ms
                  </span>
                </div>
                <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-700"
                    style={{ width: `${Math.min(dbLatency * 2, 100)}%` }}
                  />
                </div>
              </div>

              <div className="flex justify-between items-center text-xs pt-2 border-t border-border">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Database className="w-3.5 h-3.5" />
                  Tables Tracked
                </span>
                <span className="font-semibold text-foreground tabular-nums">
                  {dbStats.length}
                </span>
              </div>

              <div className="flex justify-between items-center text-xs pt-2 border-t border-border">
                <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                  <Activity className="w-3.5 h-3.5" />
                  Query Status
                </span>
                <AdminPill variant="green">Healthy</AdminPill>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-8">
          <AdminTableCard className="h-full">
            <div className="px-5 py-3.5 border-b border-border">
              <h3 className="text-sm font-semibold text-foreground">
                Database Tables
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Table sizes and row counts
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className={TABLE_HEAD_ROW}>
                    <AdminTh icon={<Database className="w-3.5 h-3.5" />}>Table</AdminTh>
                    <AdminTh>Row Count</AdminTh>
                    <AdminTh align="right">Size</AdminTh>
                  </tr>
                </thead>
                <tbody>
                  {dbStats.map((t: any) => (
                    <tr key={t.table_name} className={TABLE_TR}>
                      <td className={TABLE_TD}>
                        <div className="flex items-center gap-2.5">
                          <Database className="w-4 h-4 text-muted-foreground" />
                          <span className="font-medium text-foreground">
                            {t.table_name}
                          </span>
                        </div>
                      </td>
                      <td className={`${TABLE_TD} text-muted-foreground tabular-nums`}>
                        {Number(t.row_count).toLocaleString()} rows
                      </td>
                      <td className={`${TABLE_TD} text-right`}>
                        <AdminPill variant="neutral">{t.total_size}</AdminPill>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminTableCard>
        </div>
      </div>
    </div>
  );
}
