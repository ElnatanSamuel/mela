import React from "react";
export const dynamic = 'force-dynamic';

import { db } from "@/db";
import { hotelUsers, hotels, staffAttendance } from "@/db/schema";
import { eq, desc, isNull } from "drizzle-orm";
import { AddStaffButton } from "@/components/admin/AddStaffButton";
import { UsersTable } from "@/components/admin/UsersTable";

export default async function StaffManagementPage() {
  const allUsers = await db
    .select({
      id: hotelUsers.id,
      userId: hotelUsers.userId,
      name: hotelUsers.name,
      role: hotelUsers.role,
      payType: hotelUsers.payType,
      payRate: hotelUsers.payRate,
      hotelName: hotels.name,
      createdAt: hotelUsers.createdAt,
    })
    .from(hotelUsers)
    .leftJoin(hotels, eq(hotels.id, hotelUsers.hotelId))
    .orderBy(desc(hotelUsers.createdAt));

  const openAttendance = await db
    .select({
      userId: staffAttendance.userId,
      clockIn: staffAttendance.clockIn,
    })
    .from(staffAttendance)
    .where(isNull(staffAttendance.clockOut));

  const activeMap = new Map(openAttendance.map((a) => [a.userId, a.clockIn]));

  const hotelsList = await db.select({ id: hotels.id, name: hotels.name }).from(hotels).where(isNull(hotels.parentId));

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Users
          </h2>
          <p className="text-muted-foreground text-xs mt-0.5">
            Manage staff across all hotels
          </p>
        </div>
        <AddStaffButton hotelsList={hotelsList} />
      </div>

      <UsersTable
        users={allUsers.map((u) => {
          const clockInAt = activeMap.get(u.userId);
          return {
            ...u,
            isClockedIn: !!clockInAt,
            clockInTime: clockInAt ? (clockInAt instanceof Date ? clockInAt : new Date(clockInAt)).toISOString() : null,
            createdAt: u.createdAt ? (u.createdAt instanceof Date ? u.createdAt : new Date(u.createdAt)).toISOString() : null,
          };
        })}
      />
    </div>
  );
}
