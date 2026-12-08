"use client";

import React, { useState, useMemo } from "react";
import { Users, Shield, Building2, Calendar, Clock, Banknote } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { UserRowActions } from "@/components/admin/UserActions";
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

export interface AdminUserRow {
  id: string;
  userId: string;
  name: string | null;
  role: string;
  payType?: string;
  payRate?: string;
  isClockedIn?: boolean;
  clockInTime?: string | null;
  hotelName: string | null;
  createdAt: string | null;
}

export function UsersTable({ users }: { users: AdminUserRow[] }) {
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const roles = useMemo(
    () => Array.from(new Set(users.map((u) => u.role).filter(Boolean))).sort(),
    [users],
  );

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (u.name && u.name.toLowerCase().includes(q)) ||
        u.userId.toLowerCase().includes(q) ||
        (u.hotelName && u.hotelName.toLowerCase().includes(q)) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [users, roleFilter, search]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <AdminTableCard>
      <AdminTableToolbar
        search={search}
        onSearchChange={(v) => { setSearch(v); setPage(1); }}
        placeholder="Search name, hotel, role..."
        rightText={`${paginated.length} on this page`}
        filters={
          <select
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            className="bg-background border border-border rounded-md px-3 py-1.5 text-xs font-medium text-foreground focus:outline-none cursor-pointer"
          >
            <option value="all">Role: All</option>
            {roles.map((r) => (
              <option key={r} value={r}>
                {r.replaceAll("_", " ")}
              </option>
            ))}
          </select>
        }
      />

      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className={TABLE_HEAD_ROW}>
              <AdminTh icon={<Users className="w-3.5 h-3.5" />}>Name</AdminTh>
              <AdminTh icon={<Shield className="w-3.5 h-3.5" />}>Role</AdminTh>
              <AdminTh icon={<Building2 className="w-3.5 h-3.5" />}>Hotel</AdminTh>
              <AdminTh icon={<Clock className="w-3.5 h-3.5" />}>Clock</AdminTh>
              <AdminTh icon={<Banknote className="w-3.5 h-3.5" />}>Pay</AdminTh>
              <AdminTh icon={<Calendar className="w-3.5 h-3.5" />}>Added</AdminTh>
              <AdminTh align="right">Actions</AdminTh>
            </tr>
          </thead>
          <tbody>
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center">
                  <Users className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
                  <p className="text-xs font-medium text-muted-foreground">
                    No users found
                  </p>
                </td>
              </tr>
            ) : (
              paginated.map((u) => (
                <tr key={u.id} className={TABLE_TR}>
                  <td className={TABLE_TD}>
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-muted rounded-md flex items-center justify-center border border-border shrink-0">
                        <Users className="w-3.5 h-3.5 text-muted-foreground" />
                      </div>
                      <span className="font-medium text-foreground">
                        {u.name || u.userId?.slice(0, 8) || "N/A"}
                      </span>
                    </div>
                  </td>
                  <td className={TABLE_TD}>
                    <AdminPill
                      variant={
                        u.role === "platform_admin"
                          ? "amber"
                          : u.role === "owner"
                            ? "blue"
                            : u.role === "manager"
                              ? "green"
                              : "neutral"
                      }
                    >
                      {u.role?.replaceAll("_", " ")}
                    </AdminPill>
                  </td>
                  <td className={`${TABLE_TD} text-muted-foreground`}>
                    {u.hotelName || "Platform"}
                  </td>
                  <td className={TABLE_TD}>
                    <AdminPill variant={u.isClockedIn ? "green" : "neutral"}>
                      {u.isClockedIn
                        ? `In ${u.clockInTime ? new Date(u.clockInTime).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : ""}`
                        : "Out"}
                    </AdminPill>
                  </td>
                  <td className={`${TABLE_TD} text-muted-foreground font-mono`}>
                    {Number(u.payRate || 0) > 0
                      ? `${formatCurrency(u.payRate || "0")}/${u.payType === "monthly" ? "mo" : "hr"}`
                      : "—"}
                  </td>
                  <td className={`${TABLE_TD} text-muted-foreground`}>
                    {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : "N/A"}
                  </td>
                  <td className={`${TABLE_TD} text-right`}>
                    <UserRowActions id={u.id} userId={u.userId} role={u.role} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <AdminTableFooter
        shown={paginated.length}
        total={filtered.length}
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
