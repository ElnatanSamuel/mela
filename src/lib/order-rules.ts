export const ORDER_STATUS_TRANSITIONS: Record<string, string[]> = {
  pending: ["confirmed", "preparing", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["served", "cancelled"],
  served: ["completed"],
  completed: [],
  cancelled: [],
};

export const VALID_PAYMENT_STATUSES = ["unpaid", "partially_paid", "paid", "failed"] as const;

export const PAYMENT_CONFIRM_ROLES = ["owner", "manager", "biller", "platform_admin"] as const;

export function canConfirmOrderPayment(role: string | null | undefined): boolean {
  return typeof role === "string" && (PAYMENT_CONFIRM_ROLES as readonly string[]).includes(role);
}

export function shouldRestoreInventoryOnCancel(previousStatus: string): boolean {
  return previousStatus === "preparing" || previousStatus === "ready";
}

export function canGuestCancelOrder(order: { status: string; paymentStatus: string }): boolean {
  return order.status === "pending" && order.paymentStatus === "unpaid";
}

/**
 * Resolves the table IDs a waiter should see when table assignment is enabled.
 * If a table's assigned waiter has not clocked in, that table is shifted
 * deterministically (round-robin) to the currently clocked-in waiters.
 */
export function resolveEffectiveAssignedTableIds({
  userId,
  allAssignments,
  clockedInWaiterIds,
}: {
  userId: string;
  allAssignments: { tableId: string; userId: string }[];
  clockedInWaiterIds: string[];
}): string[] {
  const directTables = allAssignments
    .filter((a) => a.userId === userId)
    .map((a) => a.tableId);

  if (clockedInWaiterIds.length === 0) {
    return directTables;
  }

  const clockedInSet = new Set(clockedInWaiterIds);
  if (!clockedInSet.has(userId)) {
    return directTables;
  }

  const result = new Set(directTables);
  const orphanedTables = allAssignments
    .filter((a) => !clockedInSet.has(a.userId))
    .map((a) => a.tableId)
    .sort();

  orphanedTables.forEach((tableId, idx) => {
    if (clockedInWaiterIds[idx % clockedInWaiterIds.length] === userId) {
      result.add(tableId);
    }
  });

  return [...result];
}

export function isValidPaymentStatus(
  status: unknown
): status is (typeof VALID_PAYMENT_STATUSES)[number] {
  return (
    typeof status === "string" &&
    (VALID_PAYMENT_STATUSES as readonly string[]).includes(status)
  );
}

/**
 * Formats a Date as YYYY-MM-DD in East Africa Time (UTC+3, Africa/Addis_Ababa).
 */
export function getAddisDateString(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Addis_Ababa",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/**
 * Returns [dayStart, dayEnd) UTC Date bounds for a YYYY-MM-DD day in Africa/Addis_Ababa (UTC+3).
 */
export function getAddisDayBounds(dateStr: string): {
  dayStart: Date;
  dayEnd: Date;
} {
  const dayStart = new Date(`${dateStr}T00:00:00+03:00`);
  const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60 * 1000);
  return { dayStart, dayEnd };
}

/**
 * Returns [start, end] UTC Date bounds for a YYYY-MM month in Africa/Addis_Ababa (UTC+3).
 */
export function getAddisMonthBounds(monthParam?: string | null): {
  start: Date;
  end: Date;
  yearMonth: string;
} {
  const today = getAddisDateString();
  const [y, m] =
    monthParam && /^\d{4}-\d{2}$/.test(monthParam)
      ? monthParam.split("-").map(Number)
      : today.split("-").slice(0, 2).map(Number);
  const yearMonth = `${y}-${String(m).padStart(2, "0")}`;
  const start = new Date(`${yearMonth}-01T00:00:00+03:00`);
  const nextMonthY = m === 12 ? y + 1 : y;
  const nextMonthM = m === 12 ? 1 : m + 1;
  const nextYearMonth = `${nextMonthY}-${String(nextMonthM).padStart(2, "0")}`;
  const end = new Date(new Date(`${nextYearMonth}-01T00:00:00+03:00`).getTime() - 1);
  return { start, end, yearMonth };
}
