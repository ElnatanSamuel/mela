import { NextResponse } from "next/server";
import { db } from "@/db";
import {
  hotelUsers,
  staffAttendance,
  hotelExpenses,
  recurringInventoryExpenses,
  inventoryItems,
  orders,
} from "@/db/schema";
import { and, desc, eq, gte, lte, sql } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { logAudit } from "@/lib/audit";
import { getAddisMonthBounds } from "@/lib/order-rules";

// Addis Ababa month bounds live in @/lib/order-rules.ts

export async function GET(req: Request) {
  try {
    const roleInfo = await getUserRole();
    if (!roleInfo || !roleInfo.hotelId || !["owner", "manager"].includes(roleInfo.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const { start, end, yearMonth } = getAddisMonthBounds(searchParams.get("month"));
    const hotelId = roleInfo.hotelId;

    const [paidOrders, staffList, monthAttendance, expenses, recurringItems, invItems] =
      await Promise.all([
        db
          .select({
            id: orders.id,
            totalAmount: orders.totalAmount,
            orderType: orders.orderType,
            createdAt: orders.createdAt,
          })
          .from(orders)
          .where(
            and(
              eq(orders.hotelId, hotelId),
              eq(orders.paymentStatus, "paid"),
              gte(orders.createdAt, start),
              lte(orders.createdAt, end)
            )
          )
          .orderBy(desc(orders.createdAt)),
        db
          .select({
            id: hotelUsers.id,
            userId: hotelUsers.userId,
            name: hotelUsers.name,
            role: hotelUsers.role,
            payType: hotelUsers.payType,
            payRate: hotelUsers.payRate,
          })
          .from(hotelUsers)
          .where(eq(hotelUsers.hotelId, hotelId)),
        db
          .select({
            userId: staffAttendance.userId,
            clockIn: staffAttendance.clockIn,
            clockOut: staffAttendance.clockOut,
          })
          .from(staffAttendance)
          .where(
            and(
              eq(staffAttendance.hotelId, hotelId),
              gte(staffAttendance.clockIn, start),
              lte(staffAttendance.clockIn, end)
            )
          ),
        db
          .select()
          .from(hotelExpenses)
          .where(
            and(
              eq(hotelExpenses.hotelId, hotelId),
              gte(hotelExpenses.paidAt, start),
              lte(hotelExpenses.paidAt, end)
            )
          )
          .orderBy(desc(hotelExpenses.paidAt)),
        db
          .select()
          .from(recurringInventoryExpenses)
          .where(and(eq(recurringInventoryExpenses.hotelId, hotelId), eq(recurringInventoryExpenses.isActive, true)))
          .orderBy(recurringInventoryExpenses.nextDueAt),
        db
          .select({
            id: inventoryItems.id,
            name: inventoryItems.name,
            unit: inventoryItems.unit,
            stockQuantity: inventoryItems.stockQuantity,
            unitPrice: inventoryItems.unitPrice,
          })
          .from(inventoryItems)
          .where(and(eq(inventoryItems.hotelId, hotelId), eq(inventoryItems.isActive, true))),
      ]);

    const totalIncoming = paidOrders.reduce((s, o) => s + parseFloat(o.totalAmount || "0"), 0);

    // Group attendance minutes per staff userId
    const minutesByUser = new Map<string, number>();
    const nowMs = Date.now();
    for (const rec of monthAttendance) {
      const endMs = rec.clockOut ? new Date(rec.clockOut).getTime() : nowMs;
      const mins = Math.max(0, Math.round((endMs - new Date(rec.clockIn).getTime()) / 60000));
      minutesByUser.set(rec.userId, (minutesByUser.get(rec.userId) || 0) + mins);
    }

    // Group staff payouts logged this month
    const paidByStaff = new Map<string, number>();
    for (const exp of expenses) {
      if (exp.category === "staff" && exp.staffUserId) {
        paidByStaff.set(exp.staffUserId, (paidByStaff.get(exp.staffUserId) || 0) + parseFloat(exp.amount || "0"));
      }
    }

    const payroll = staffList
      .filter((s) => s.role !== "owner" && s.role !== "platform_admin")
      .map((s) => {
        const minutesWorked = minutesByUser.get(s.userId) || 0;
        const hoursWorked = Number((minutesWorked / 60).toFixed(2));
        const rate = parseFloat(s.payRate || "0");
        const calculatedPay = s.payType === "monthly" ? rate : hoursWorked * rate;
        const paidThisMonth = paidByStaff.get(s.userId) || 0;
        return {
          ...s,
          minutesWorked,
          hoursWorked,
          calculatedPay: Number(calculatedPay.toFixed(2)),
          paidThisMonth: Number(paidThisMonth.toFixed(2)),
          remainingDue: Math.max(0, Number((calculatedPay - paidThisMonth).toFixed(2))),
        };
      });

    const totalStaffPay = payroll.reduce((s, p) => s + p.calculatedPay, 0);
    const totalPayrollOwed = payroll.reduce((s, p) => s + p.remainingDue, 0);
    const nonStaffExpenses = expenses
      .filter((e) => e.category !== "staff")
      .reduce((s, e) => s + parseFloat(e.amount || "0"), 0);
    const currentInventoryValue = invItems.reduce(
      (s, i) => s + parseFloat(i.stockQuantity || "0") * parseFloat(i.unitPrice || "0"),
      0
    );
    const totalOutgoing = totalStaffPay + nonStaffExpenses;

    return NextResponse.json({
      month: yearMonth,
      summary: {
        totalIncoming: Number(totalIncoming.toFixed(2)),
        totalOutgoing: Number(totalOutgoing.toFixed(2)),
        netBalance: Number((totalIncoming - totalOutgoing).toFixed(2)),
        totalStaffPay: Number(totalStaffPay.toFixed(2)),
        totalPayrollOwed: Number(totalPayrollOwed.toFixed(2)),
        currentInventoryValue: Number(currentInventoryValue.toFixed(2)),
      },
      incomingOrders: paidOrders.slice(0, 50),
      expenses,
      payroll,
      recurringItems,
      inventoryItems: invItems,
    });
  } catch (err: any) {
    console.error("Billing GET error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const roleInfo = await getUserRole();
    if (!roleInfo || !roleInfo.hotelId || !["owner", "manager"].includes(roleInfo.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const hotelId = roleInfo.hotelId;
    const body = await req.json();
    const { action } = body;

    if (action === "add_expense" || action === "pay_staff") {
      const amountNum = parseFloat(String(body.amount));
      if (!Number.isFinite(amountNum) || amountNum <= 0) {
        return NextResponse.json({ error: "Valid amount required" }, { status: 400 });
      }
      const category =
        action === "pay_staff"
          ? "staff"
          : ["staff", "inventory", "recurring", "other"].includes(body.category)
          ? body.category
          : "other";
      const title = String(body.title || "").trim() || (category === "staff" ? "Staff Payment" : "Expense");
      const paidAt = body.paidAt ? new Date(body.paidAt) : new Date();
      if (Number.isNaN(paidAt.getTime())) {
        return NextResponse.json({ error: "Invalid paidAt date" }, { status: 400 });
      }

      let validStaffUserId: string | null = null;
      if (body.staffUserId) {
        const [staffRow] = await db
          .select({ userId: hotelUsers.userId })
          .from(hotelUsers)
          .where(and(eq(hotelUsers.hotelId, hotelId), eq(hotelUsers.userId, body.staffUserId)))
          .limit(1);
        if (!staffRow) {
          return NextResponse.json({ error: "Staff member not found for this hotel" }, { status: 400 });
        }
        validStaffUserId = staffRow.userId;
      }

      const [expense] = await db
        .insert(hotelExpenses)
        .values({
          hotelId,
          category,
          title,
          amount: amountNum.toFixed(2),
          staffUserId: validStaffUserId,
          notes: body.notes?.trim() || null,
          paidAt,
        })
        .returning();

      await logAudit({
        hotelId,
        userId: roleInfo.userId,
        action: "CREATE_EXPENSE",
        entityType: "hotel_expense",
        entityId: expense.id,
        newData: expense,
      });

      return NextResponse.json(expense);
    }

    if (action === "add_recurring") {
      const name = String(body.name || "").trim();
      const unit = String(body.unit || "unit").trim();
      const qty = parseFloat(String(body.quantity || "1"));
      const unitCost = parseFloat(String(body.unitCost || "0"));
      const frequency = ["daily", "weekly", "monthly"].includes(body.frequency) ? body.frequency : "weekly";

      if (!name || !Number.isFinite(qty) || qty <= 0 || !Number.isFinite(unitCost) || unitCost < 0) {
        return NextResponse.json({ error: "Valid name, quantity, and unit cost required" }, { status: 400 });
      }

      let validInventoryItemId: string | null = null;
      if (body.inventoryItemId) {
        const [inv] = await db
          .select({ id: inventoryItems.id })
          .from(inventoryItems)
          .where(and(eq(inventoryItems.id, body.inventoryItemId), eq(inventoryItems.hotelId, hotelId)))
          .limit(1);
        if (!inv) {
          return NextResponse.json({ error: "Inventory item not found" }, { status: 400 });
        }
        validInventoryItemId = inv.id;
      }

      const [item] = await db
        .insert(recurringInventoryExpenses)
        .values({
          hotelId,
          inventoryItemId: validInventoryItemId,
          name,
          unit,
          quantity: qty.toFixed(2),
          unitCost: unitCost.toFixed(2),
          frequency,
          nextDueAt: body.nextDueAt ? new Date(body.nextDueAt) : new Date(),
        })
        .returning();

      return NextResponse.json(item);
    }

    if (action === "log_recurring") {
      const { recurringId } = body;
      const [rec] = await db
        .select()
        .from(recurringInventoryExpenses)
        .where(and(eq(recurringInventoryExpenses.id, recurringId), eq(recurringInventoryExpenses.hotelId, hotelId)))
        .limit(1);

      if (!rec) {
        return NextResponse.json({ error: "Recurring item not found" }, { status: 404 });
      }

      const totalCost = parseFloat(rec.quantity) * parseFloat(rec.unitCost);
      const nextDue = new Date();
      if (rec.frequency === "daily") nextDue.setDate(nextDue.getDate() + 1);
      else if (rec.frequency === "monthly") nextDue.setMonth(nextDue.getMonth() + 1);
      else nextDue.setDate(nextDue.getDate() + 7);

      const [expense] = await db.transaction(async (tx) => {
        const exp = await tx
          .insert(hotelExpenses)
          .values({
            hotelId,
            category: "recurring",
            title: `${rec.name} (${rec.quantity} ${rec.unit})`,
            amount: totalCost.toFixed(2),
            recurringItemId: rec.id,
            paidAt: new Date(),
          })
          .returning();

        await tx
          .update(recurringInventoryExpenses)
          .set({ lastLoggedAt: new Date(), nextDueAt: nextDue })
          .where(eq(recurringInventoryExpenses.id, rec.id));

        if (rec.inventoryItemId) {
          await tx
            .update(inventoryItems)
            .set({
              stockQuantity: sql`${inventoryItems.stockQuantity} + ${rec.quantity}`,
              updatedAt: new Date(),
            })
            .where(and(eq(inventoryItems.id, rec.inventoryItemId), eq(inventoryItems.hotelId, hotelId)));
        }

        return exp;
      });

      return NextResponse.json(expense);
    }

    if (action === "delete_recurring") {
      await db
        .update(recurringInventoryExpenses)
        .set({ isActive: false })
        .where(and(eq(recurringInventoryExpenses.id, body.id), eq(recurringInventoryExpenses.hotelId, hotelId)));
      return NextResponse.json({ success: true });
    }

    if (action === "delete_expense") {
      await db
        .delete(hotelExpenses)
        .where(and(eq(hotelExpenses.id, body.id), eq(hotelExpenses.hotelId, hotelId)));
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (err: any) {
    console.error("Billing POST error:", err);
    return NextResponse.json({ error: err.message || "Internal server error" }, { status: 500 });
  }
}
