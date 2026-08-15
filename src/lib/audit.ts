import { db } from "@/db";
import { auditLogs } from "@/db/schema";

export async function logAudit(params: {
  hotelId: string;
  userId: string | null;
  action: string;
  entityType: string;
  entityId?: string;
  oldData?: Record<string, unknown>;
  newData?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      hotelId: params.hotelId,
      userId: params.userId,
      action: params.action,
      entityType: params.entityType,
      entityId: params.entityId || "",
      oldData: params.oldData ? JSON.stringify(params.oldData) : null,
      newData: params.newData ? JSON.stringify(params.newData) : null,
    });
  } catch (e) {
    console.error("[audit] Failed to log:", e);
  }
}
