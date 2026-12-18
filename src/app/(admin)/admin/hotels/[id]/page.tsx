import React from "react";
export const dynamic = 'force-dynamic';

import { db } from "@/db";
import { hotels, hotelUsers, menuItems, orders, tables } from "@/db/schema";
import { eq, count, sum, desc, inArray } from "drizzle-orm";
import {
  MapPin,
  Phone,
  Users,
  Utensils,
  ShoppingBag,
  ArrowLeft,
  ShieldCheck,
  Clock,
  Wallet,
  Globe,
  Building2,
  Hash,
  Banknote,
  CheckCircle2,
  Calendar,
  FileText,
  ExternalLink,
} from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AddStaffButton } from "@/components/admin/AddStaffButton";
import { UserRowActions } from "@/components/admin/UserActions";
import { HotelSettingsButton } from "@/components/admin/HotelActions";
import {
  AdminPill,
  AdminTableCard,
  AdminTh,
  TABLE_HEAD_ROW,
  TABLE_TR,
  TABLE_TD,
} from "@/components/admin/AdminTable";

export default async function HotelDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: hotelId } = await params;

  const isUuid = hotelId.length === 36 && hotelId.includes("-");
  const [hotel] = await db
    .select()
    .from(hotels)
    .where(isUuid ? eq(hotels.id, hotelId) : eq(hotels.slug, hotelId));

  if (!hotel) notFound();

  const staff = await db
    .select({
      id: hotelUsers.id,
      userId: hotelUsers.userId,
      name: hotelUsers.name,
      role: hotelUsers.role,
      createdAt: hotelUsers.createdAt,
    })
    .from(hotelUsers)
    .where(eq(hotelUsers.hotelId, hotel.id))
    .orderBy(desc(hotelUsers.role));

  const [menuCount] = await db
    .select({ value: count() })
    .from(menuItems)
    .where(eq(menuItems.hotelId, hotel.id));

  const [orderCount] = await db
    .select({ value: count() })
    .from(orders)
    .where(eq(orders.hotelId, hotel.id));
  const [totalRevenue] = await db
    .select({ value: sum(orders.totalAmount) })
    .from(orders)
    .where(eq(orders.hotelId, hotel.id));

  const recentOrders = await db
    .select({
      id: orders.id,
      tableId: orders.tableId,
      tableNumber: tables.tableNumber,
      totalAmount: orders.totalAmount,
      status: orders.status,
      createdAt: orders.createdAt,
    })
    .from(orders)
    .leftJoin(tables, eq(orders.tableId, tables.id))
    .where(eq(orders.hotelId, hotel.id))
    .orderBy(desc(orders.createdAt))
    .limit(8);

  const branches = await db
    .select({
      id: hotels.id,
      name: hotels.name,
      slug: hotels.slug,
      location: hotels.location,
      phone: hotels.phone,
      subscriptionStatus: hotels.subscriptionStatus,
      subscriptionExpiresAt: hotels.subscriptionExpiresAt,
      createdAt: hotels.createdAt,
    })
    .from(hotels)
    .where(eq(hotels.parentId, hotel.id))
    .orderBy(desc(hotels.createdAt));

  const branchIds = branches.map((b) => b.id);
  const [branchOrders, branchMenus, branchStaff] = branchIds.length > 0
    ? await Promise.all([
        db.select({ hotelId: orders.hotelId, orderCount: count(), revenue: sum(orders.totalAmount) })
          .from(orders)
          .where(inArray(orders.hotelId, branchIds))
          .groupBy(orders.hotelId),
        db.select({ hotelId: menuItems.hotelId, menuCount: count() })
          .from(menuItems)
          .where(inArray(menuItems.hotelId, branchIds))
          .groupBy(menuItems.hotelId),
        db.select({ hotelId: hotelUsers.hotelId, staffCount: count() })
          .from(hotelUsers)
          .where(inArray(hotelUsers.hotelId, branchIds))
          .groupBy(hotelUsers.hotelId),
      ])
    : [[], [], []];

  const orderMap = new Map(branchOrders.map((r) => [r.hotelId, r]));
  const menuMap = new Map(branchMenus.map((r) => [r.hotelId, r.menuCount]));
  const staffMap = new Map(branchStaff.map((r) => [r.hotelId, r.staffCount]));

  const branchAnalytics = branches.map((branch) => {
    const o = orderMap.get(branch.id);
    return {
      branchId: branch.id,
      orderCount: Number(o?.orderCount || 0),
      revenue: Number(o?.revenue || 0),
      menuItems: Number(menuMap.get(branch.id) || 0),
      staffCount: Number(staffMap.get(branch.id) || 0),
    };
  });

  const stats = [
    {
      label: "Total Revenue",
      value: `ETB ${Number(totalRevenue?.value || 0).toLocaleString()}`,
      icon: Wallet,
    },
    {
      label: "Total Orders",
      value: orderCount.value,
      icon: ShoppingBag,
    },
    {
      label: "Menu Items",
      value: menuCount.value,
      icon: Utensils,
    },
    {
      label: "Staff Members",
      value: staff.length,
      icon: Users,
    },
  ];

  return (
    <div className="min-h-screen bg-background pb-20 -m-6 lg:-m-8">
      <div className="relative h-[300px] w-full overflow-hidden bg-neutral-900">
        {hotel.bannerUrl ? (
          <img
            src={hotel.bannerUrl}
            alt=""
            className="w-full h-full object-cover opacity-50 grayscale hover:grayscale-0 transition-all duration-700"
          />
        ) : (
          <div className="w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-neutral-200 to-neutral-400 opacity-20" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/90 via-neutral-950/40 to-transparent" />

        <div className="absolute top-8 left-8 flex items-center gap-4 z-20">
          <Link
            href="/admin/hotels"
            className="p-3 bg-black/40 backdrop-blur-md border border-white/20 rounded-xl text-white hover:bg-white hover:text-black transition-all shadow-lg"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
        </div>

        <div className="absolute bottom-0 left-8 right-8 flex flex-col md:flex-row md:items-end justify-between pb-8 gap-6">
          <div className="flex items-center gap-8">
            {hotel.logoUrl ? (
              <div className="w-24 h-24 md:w-32 md:h-32 bg-white rounded-[20px] p-4 shadow-lg flex items-center justify-center border border-white/10 group-hover:scale-105 transition-transform duration-500">
                <img
                  src={hotel.logoUrl}
                  alt={hotel.name}
                  className="max-w-full max-h-full object-contain"
                />
              </div>
            ) : (
              <div className="w-20 h-20 bg-white rounded-xl flex items-center justify-center border border-white/10">
                <Building2 className="w-10 h-10 text-neutral-600" />
              </div>
            )}

            <div className="space-y-6">
              <div className="flex items-center gap-6 flex-wrap">
                <h1 className="text-3xl md:text-4xl font-black text-white tracking-tighter uppercase leading-none">
                  {hotel.name}
                </h1>
                <div className="flex items-center gap-3 bg-white/10 backdrop-blur-md px-4 py-2 rounded-full border border-white/10">
                  <MapPin className="w-3.5 h-3.5 text-white/60" />
                  <span className="text-[11px] font-black text-white uppercase tracking-widest">
                    {hotel.location || "Location not set"}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
                <p className="text-white text-[11px] font-black uppercase tracking-[0.3em] flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-white" />
                  Expires:{" "}
                  <span className="text-white">
                    {hotel.subscriptionExpiresAt
                      ? new Date(hotel.subscriptionExpiresAt).toLocaleDateString()
                      : "Lifetime Access"}
                  </span>
                </p>
                <p className="text-white text-[11px] font-black uppercase tracking-[0.3em] flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-white" />
                  /{hotel.slug}
                </p>
                <p className="text-white text-[11px] font-black uppercase tracking-[0.3em] flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-white" />
                  {hotel.phone || "No phone"}
                </p>
                {branches.length > 0 && (
                  <p className="text-white text-[11px] font-black uppercase tracking-[0.3em] flex items-center gap-2.5">
                    <Building2 className="w-4 h-4 text-white" />
                    {branches.length} Branch{branches.length !== 1 ? "es" : ""}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 pb-2">
            <HotelSettingsButton hotel={hotel as any} />
          </div>
        </div>
      </div>

      <div className="px-8 pt-12 space-y-12">
        {(hotel.businessLicenseNumber || hotel.businessLicenseUrl || hotel.applicantEmail) && (
          <div className="bg-card border border-border rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Application & Business License
                </h3>
                <AdminPill variant={hotel.status === "approved" ? "green" : hotel.status === "rejected" ? "red" : "amber"}>
                  {hotel.status}
                </AdminPill>
              </div>
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-muted-foreground">
                {hotel.subscriptionPlan && (
                  <span>Plan: <strong className="text-foreground">{hotel.subscriptionPlan}</strong></span>
                )}
                {hotel.businessLicenseNumber && (
                  <span>License No: <strong className="text-foreground">{hotel.businessLicenseNumber}</strong></span>
                )}
                {hotel.applicantName && (
                  <span>Applicant: <strong className="text-foreground">{hotel.applicantName}</strong></span>
                )}
                {hotel.applicantEmail && (
                  <span>Email: <strong className="text-foreground">{hotel.applicantEmail}</strong></span>
                )}
              </div>
            </div>
            {hotel.businessLicenseUrl && (
              <a
                href={hotel.businessLicenseUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-primary text-primary-foreground text-xs font-bold uppercase tracking-wider hover:opacity-90 transition-opacity shrink-0 w-fit"
              >
                View License
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="group relative bg-card border border-border p-8 rounded-2xl transition-colors overflow-hidden"
            >
              <div className="relative z-10">
                <p className="text-[11px] font-black text-muted-foreground uppercase tracking-[0.2em]">
                  {stat.label}
                </p>
                <p className="text-3xl font-black text-foreground tracking-tighter mt-2">
                  {stat.value}
                </p>
              </div>
            </div>
          ))}
        </div>

        {branches.length > 0 && (
          <div className="space-y-6">
            <div>
              <h2 className="text-lg font-black text-foreground uppercase tracking-tight flex items-center gap-3">
                <Building2 className="w-5 h-5 text-muted-foreground" />
                Branches
              </h2>
              <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mt-1">
                {branches.length} location{branches.length !== 1 ? "s" : ""} — share menu &amp; subscription, separate orders &amp; staff
              </p>
            </div>

            <div
              className={`grid gap-4 ${
                branches.length === 1
                  ? "grid-cols-1"
                  : branches.length === 2
                  ? "grid-cols-1 md:grid-cols-2"
                  : "grid-cols-1 md:grid-cols-2 lg:grid-cols-3"
              }`}
            >
              {branches.map((branch) => {
                const analytics = branchAnalytics.find((a) => a.branchId === branch.id);
                return (
                  <div
                    key={branch.id}
                    className="bg-card border border-border rounded-xl p-5 hover:border-muted-foreground/30 transition-all"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h3 className="text-sm font-black text-foreground uppercase tracking-tight">
                          {branch.name}
                        </h3>
                        <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-0.5">
                          /{branch.slug}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border ${
                          branch.subscriptionStatus === "active"
                            ? "bg-green-50 text-green-600 border-green-200"
                            : branch.subscriptionStatus === "trialing"
                            ? "bg-blue-50 text-blue-600 border-blue-200"
                            : "bg-red-50 text-red-600 border-red-200"
                        }`}
                      >
                        {branch.subscriptionStatus}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[9px] font-bold text-muted-foreground mb-4">
                      {branch.location && (
                        <span className="flex items-center gap-1">
                          <MapPin className="w-2.5 h-2.5" /> {branch.location}
                        </span>
                      )}
                      {branch.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-2.5 h-2.5" /> {branch.phone}
                        </span>
                      )}
                    </div>

                    <div
                      className={`grid gap-3 ${
                        branches.length === 1 ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-2"
                      }`}
                    >
                      <div className="bg-muted rounded-lg p-3">
                        <p className="text-[8px] font-black uppercase tracking-widest text-muted-foreground">Orders</p>
                        <p className="text-sm font-black text-foreground mt-0.5">{analytics?.orderCount || 0}</p>
                      </div>
                      <div className="bg-muted rounded-lg p-3">
                        <p className="text-[8px] font-black uppercase tracking-widest text-muted-foreground">Revenue</p>
                        <p className="text-sm font-black text-foreground mt-0.5">ETB {(analytics?.revenue || 0).toLocaleString()}</p>
                      </div>
                      <div className="bg-muted rounded-lg p-3">
                        <p className="text-[8px] font-black uppercase tracking-widest text-muted-foreground">Menu</p>
                        <p className="text-sm font-black text-foreground mt-0.5">{analytics?.menuItems || 0} items</p>
                      </div>
                      <div className="bg-muted rounded-lg p-3">
                        <p className="text-[8px] font-black uppercase tracking-widest text-muted-foreground">Staff</p>
                        <p className="text-sm font-black text-foreground mt-0.5">{analytics?.staffCount || 0}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-8 space-y-6">
            <AdminTableCard>
              <div className="px-5 py-3.5 border-b border-border flex justify-between items-center">
                <h3 className="text-sm font-semibold text-foreground">
                  Recent Orders
                </h3>
                <span className="text-xs text-muted-foreground">
                  Latest {recentOrders.length}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className={TABLE_HEAD_ROW}>
                      <AdminTh icon={<Hash className="w-3.5 h-3.5" />}>Order</AdminTh>
                      <AdminTh>Table</AdminTh>
                      <AdminTh icon={<Banknote className="w-3.5 h-3.5" />}>Amount</AdminTh>
                      <AdminTh icon={<CheckCircle2 className="w-3.5 h-3.5" />}>Status</AdminTh>
                      <AdminTh icon={<Calendar className="w-3.5 h-3.5" />} align="right">Date</AdminTh>
                    </tr>
                  </thead>
                  <tbody>
                    {recentOrders.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-5 py-12 text-center">
                          <ShoppingBag className="w-6 h-6 text-muted-foreground/40 mx-auto mb-2" />
                          <p className="text-xs font-medium text-muted-foreground">
                            No orders yet
                          </p>
                        </td>
                      </tr>
                    ) : (
                      recentOrders.map((order) => (
                        <tr key={order.id} className={TABLE_TR}>
                          <td className={`${TABLE_TD} font-mono text-xs text-muted-foreground`}>
                            #{order.id.slice(0, 8)}
                          </td>
                          <td className={`${TABLE_TD} text-muted-foreground`}>
                            {order.tableNumber ? `Table ${order.tableNumber}` : order.tableId ? `Table ${order.tableId.slice(0, 4)}` : "—"}
                          </td>
                          <td className={`${TABLE_TD} font-medium`}>
                            ETB {Number(order.totalAmount).toLocaleString()}
                          </td>
                          <td className={TABLE_TD}>
                            <AdminPill
                              variant={
                                order.status === "completed"
                                  ? "green"
                                  : order.status === "cancelled"
                                    ? "red"
                                    : order.status === "pending"
                                      ? "amber"
                                      : "blue"
                              }
                            >
                              {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                            </AdminPill>
                          </td>
                          <td className={`${TABLE_TD} text-right`}>
                            <span className="text-xs text-foreground">
                              {new Date(order.createdAt).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                            <span className="block text-[11px] text-muted-foreground">
                              {new Date(order.createdAt).toLocaleDateString()}
                            </span>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </AdminTableCard>
          </div>

          <div className="lg:col-span-4 space-y-8">
            <div className="bg-card border border-border rounded-2xl p-8">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h3 className="text-xs font-black text-foreground uppercase tracking-widest">
                    Subscription
                  </h3>
                  <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                    Plan
                  </p>
                </div>
                <div className="p-2 bg-neutral-900 rounded-xl">
                  <ShieldCheck className="w-4 h-4 text-white" />
                </div>
              </div>

              <div className="space-y-6">
                <div>
                  <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-1">
                    Current Plan
                  </p>
                  <p className="text-xl font-black text-foreground uppercase tracking-tight">
                    {hotel.subscriptionPlan}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-1">
                      Status
                    </p>
                    <span
                      className={`px-2 py-0.5 text-[8px] font-black uppercase tracking-widest border rounded-full ${
                        hotel.subscriptionStatus === "active"
                          ? "bg-green-500/10 text-green-500 border-green-500/20"
                          : hotel.subscriptionStatus === "trialing"
                            ? "bg-blue-500/10 text-blue-500 border-blue-500/20"
                            : "bg-red-500/10 text-red-500 border-red-500/20"
                      }`}
                    >
                      {hotel.subscriptionStatus}
                    </span>
                  </div>
                  <div>
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest mb-1">
                      Expires In
                    </p>
                    <p className="text-xs font-black text-foreground uppercase">
                      {hotel.subscriptionExpiresAt
                        ? `${Math.ceil((new Date(hotel.subscriptionExpiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24))} Days`
                        : "Forever"}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-8">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h3 className="text-sm font-black text-foreground uppercase tracking-widest">
                    Staff
                  </h3>
                  <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest mt-1">
                    Team members
                  </p>
                </div>
                <AddStaffButton
                  hotelsList={[{ id: hotel.id, name: hotel.name }]}
                  defaultHotelId={hotel.id}
                  compact
                />
              </div>
              <div className="space-y-4">
                {staff.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-4 bg-muted rounded-xl border border-border group"
                  >
                    <div className="flex items-center gap-4">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center text-[10px] font-black uppercase ${
                          member.role === "owner"
                            ? "bg-primary/10 text-primary"
                            : member.role === "manager"
                              ? "bg-primary/10 text-primary"
                              : "bg-muted-foreground/20 text-muted-foreground"
                        }`}
                      >
                        {member.role === "owner" ? (
                          <ShieldCheck className="w-4 h-4" />
                        ) : (
                          <Users className="w-4 h-4" />
                        )}
                      </div>
                      <div>
                        <p className="text-[10px] font-black text-foreground uppercase tracking-tight">
                          {member.name || member.userId.slice(0, 8)}
                        </p>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[8px] font-black uppercase tracking-widest text-muted-foreground bg-card px-2 py-0.5 rounded-full border border-border">
                            {member.role}
                          </span>
                        </div>
                      </div>
                    </div>
                    <UserRowActions
                      id={member.id}
                      userId={member.userId}
                      role={member.role}
                      hotelId={hotelId}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-card border border-border text-foreground rounded-2xl p-8 relative overflow-hidden group">
              <h3 className="text-xs font-black uppercase tracking-widest mb-8 flex items-center gap-3">
                Financial Info
              </h3>
              <div className="space-y-6">
                <div className="space-y-1">
                  <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                    VAT / TIN Number
                  </p>
                  <p className="text-lg font-black tracking-tight">
                    {hotel.vatNumber || "Not Set"}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-1">
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                      VAT Rate
                    </p>
                    <p className="text-lg font-black tracking-tight">
                      {((hotel.settings as any)?.vatRate ?? 0.15) * 100}%
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] font-black text-muted-foreground uppercase tracking-widest">
                      Service Charge
                    </p>
                    <p className="text-lg font-black tracking-tight">
                      {((hotel.settings as any)?.serviceChargeRate ?? 0.1) * 100}%
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-2xl p-8">
              <h3 className="text-xs font-black text-foreground uppercase tracking-widest mb-6">
                Contact Info
              </h3>
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="p-2 bg-muted rounded-lg mt-1">
                    <Phone className="w-3.5 h-3.5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-foreground uppercase">
                      Phone Number
                    </p>
                    <p className="text-xs font-bold text-muted-foreground mt-0.5">
                      {hotel.phone || "Not Set"}
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <div className="p-2 bg-muted rounded-lg mt-1">
                    <MapPin className="w-3.5 h-3.5 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black text-foreground uppercase">
                      Location
                    </p>
                    <p className="text-xs font-bold text-muted-foreground mt-0.5">
                      {hotel.location || "Not Set"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
