import { db } from "@/db";
import {
  hotels,
  hotelUsers,
  orders,
  orderItems,
  menuItems,
  tables,
  tableAssignments,
  serviceRequests,
  transactions,
  staffAttendance,
} from "@/db/schema";
import { eq, or, and, desc, asc, gte, inArray, isNull, sql } from "drizzle-orm";
import { getAddisDateString, getAddisDayBounds, resolveEffectiveAssignedTableIds } from "@/lib/order-rules";

export interface ResolvedHotel {
  id: string;
  name: string;
  slug: string;
  settings: unknown;
}

export async function resolveHotelByToken(
  token: string
): Promise<ResolvedHotel | null> {
  const [hotel] = await db
    .select({
      id: hotels.id,
      name: hotels.name,
      slug: hotels.slug,
      settings: hotels.settings,
    })
    .from(hotels)
    .where(or(eq(hotels.clockToken, token), eq(hotels.kitchenToken, token)))
    .limit(1);

  return hotel || null;
}

export async function verifyActiveHotelStaff(
  hotelId: string,
  userId: string
): Promise<boolean> {
  const [staff] = await db
    .select({ userId: hotelUsers.userId })
    .from(hotelUsers)
    .where(and(eq(hotelUsers.hotelId, hotelId), eq(hotelUsers.userId, userId)))
    .limit(1);
  return Boolean(staff);
}

export { resolveEffectiveAssignedTableIds };

export async function getAssignmentContext(
  hotelId: string,
  settings: unknown,
  role: string,
  userId?: string
): Promise<{ assignmentEnabled: boolean; assignedTableIds: string[] }> {
  const assignmentEnabled =
    (settings as Record<string, unknown> | null)?.enableTableAssignment === true;
  let assignedTableIds: string[] = [];

  if (assignmentEnabled && role === "waiter" && userId) {
    const [allAssignments, clockedInRows] = await Promise.all([
      db
        .select({
          tableId: tableAssignments.tableId,
          userId: tableAssignments.userId,
        })
        .from(tableAssignments)
        .where(eq(tableAssignments.hotelId, hotelId)),
      db
        .select({ userId: staffAttendance.userId })
        .from(staffAttendance)
        .innerJoin(
          hotelUsers,
          and(
            eq(hotelUsers.hotelId, staffAttendance.hotelId),
            eq(hotelUsers.userId, staffAttendance.userId)
          )
        )
        .where(
          and(
            eq(staffAttendance.hotelId, hotelId),
            isNull(staffAttendance.clockOut),
            eq(hotelUsers.role, "waiter")
          )
        )
        .orderBy(asc(staffAttendance.clockIn)),
    ]);

    const clockedInWaiterIds = [...new Set(clockedInRows.map((r) => r.userId))];
    assignedTableIds = resolveEffectiveAssignedTableIds({
      userId,
      allAssignments,
      clockedInWaiterIds,
    });
  }

  return { assignmentEnabled, assignedTableIds };
}

export async function getWaiterOrders({
  hotelId,
  tableIds,
  todayOnly = true,
  activeOnly = true,
  includeTransactionId = false,
}: {
  hotelId: string;
  tableIds: string[] | null;
  todayOnly?: boolean;
  activeOnly?: boolean;
  includeTransactionId?: boolean;
}) {
  if (tableIds && tableIds.length === 0) {
    return [];
  }

  const cutoff = todayOnly
    ? getAddisDayBounds(getAddisDateString()).dayStart
    : new Date(Date.now() - 24 * 60 * 60 * 1000);

  const conditions = [
    eq(orders.hotelId, hotelId),
    eq(orders.isArchived, false),
    gte(orders.createdAt, cutoff),
  ];

  if (activeOnly) {
    conditions.push(inArray(orders.status, ["pending", "confirmed", "preparing", "served"]));
  }

  if (tableIds) {
    conditions.push(inArray(orders.tableId, tableIds));
  }

  const activeOrders = await db
    .select({
      id: orders.id,
      status: orders.status,
      payment_status: orders.paymentStatus,
      order_type: orders.orderType,
      total_amount: orders.totalAmount,
      created_at: orders.createdAt,
      customer_phone: orders.customerPhone,
      payment_proof_url: orders.paymentProofUrl,
      ocr_amount: orders.ocrAmount,
      ocr_status: orders.ocrStatus,
      table_id: orders.tableId,
      tableNumber: tables.tableNumber,
      ...(includeTransactionId
        ? {
            transactionId: sql<string>`
              (SELECT ${transactions.id} FROM ${transactions}
               WHERE ${transactions.orderId} = ${orders.id}
                 AND ${transactions.status} = 'success'
               LIMIT 1)
            `,
          }
        : {}),
    })
    .from(orders)
    .leftJoin(tables, eq(orders.tableId, tables.id))
    .where(and(...conditions))
    .orderBy(desc(orders.createdAt));

  const orderIds = activeOrders.map((o) => o.id);
  const itemsByOrder: Record<
    string,
    { orderId: string; quantity: number; unitPrice: string; modifiers: unknown; name: string | null }[]
  > = {};

  if (orderIds.length > 0) {
    const allItems = await db
      .select({
        orderId: orderItems.orderId,
        quantity: orderItems.quantity,
        unitPrice: orderItems.unitPrice,
        modifiers: orderItems.modifiers,
        name: menuItems.name,
      })
      .from(orderItems)
      .leftJoin(menuItems, eq(orderItems.menuItemId, menuItems.id))
      .where(inArray(orderItems.orderId, orderIds));

    for (const item of allItems) {
      if (!itemsByOrder[item.orderId]) itemsByOrder[item.orderId] = [];
      itemsByOrder[item.orderId].push(item);
    }
  }

  return activeOrders.map((o) => ({
    ...o,
    created_at:
      o.created_at instanceof Date ? o.created_at.toISOString() : String(o.created_at),
    tableNumber: o.tableNumber ?? undefined,
    items: itemsByOrder[o.id] || [],
  }));
}

export async function getWaiterServiceRequests({
  hotelId,
  tableIds,
}: {
  hotelId: string;
  tableIds: string[] | null;
}) {
  if (tableIds && tableIds.length === 0) {
    return [];
  }

  const conditions = [
    eq(serviceRequests.hotelId, hotelId),
    eq(serviceRequests.status, "pending"),
  ];

  if (tableIds) {
    conditions.push(inArray(serviceRequests.tableId, tableIds));
  }

  const rows = await db
    .select({
      id: serviceRequests.id,
      type: serviceRequests.type,
      status: serviceRequests.status,
      tableId: serviceRequests.tableId,
      tableNumber: tables.tableNumber,
      createdAt: serviceRequests.createdAt,
    })
    .from(serviceRequests)
    .leftJoin(tables, eq(serviceRequests.tableId, tables.id))
    .where(and(...conditions))
    .orderBy(desc(serviceRequests.createdAt))
    .limit(20);

  return rows.map((r) => ({
    ...r,
    createdAt:
      r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
    tableNumber: r.tableNumber ?? undefined,
  }));
}

export async function getWaiterBoardData({
  hotelId,
  settings,
  role,
  userId,
}: {
  hotelId: string;
  settings: unknown;
  role: string;
  userId?: string;
}) {
  const { assignmentEnabled, assignedTableIds } = await getAssignmentContext(
    hotelId,
    settings,
    role,
    userId
  );

  const scopedTableIds =
    assignmentEnabled && role === "waiter" ? assignedTableIds : null;

  const [boardOrders, boardRequests] = await Promise.all([
    getWaiterOrders({ hotelId, tableIds: scopedTableIds, todayOnly: true, activeOnly: false }),
    getWaiterServiceRequests({ hotelId, tableIds: scopedTableIds }),
  ]);

  return {
    assignmentEnabled,
    assignedTableIds,
    orders: boardOrders,
    requests: boardRequests,
  };
}
