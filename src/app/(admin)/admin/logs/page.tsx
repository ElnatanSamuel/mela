import React from "react";
export const dynamic = 'force-dynamic';

import { db } from "@/db";
import { auditLogs, hotels } from "@/db/schema";
import { desc, eq, isNull } from "drizzle-orm";
import { AuditLogList } from "@/components/admin/AuditLogList";

export default async function AuditLogsPage() {
  const logs = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      oldData: auditLogs.oldData,
      newData: auditLogs.newData,
      createdAt: auditLogs.createdAt,
      hotelName: hotels.name,
      hotelSlug: hotels.slug,
    })
    .from(auditLogs)
    .leftJoin(hotels, eq(auditLogs.hotelId, hotels.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(50);

  const allHotels = await db.select().from(hotels).where(isNull(hotels.parentId));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Audit Logs
        </h2>
        <p className="text-muted-foreground text-xs mt-0.5">
          Latest {logs.length} system and hotel changes
        </p>
      </div>

      <AuditLogList initialLogs={logs} hotels={allHotels} />
    </div>
  );
}
