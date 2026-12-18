import { db } from "@/db";
export const dynamic = 'force-dynamic';

import { hotels, tables, tableAssignments } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { notFound } from "next/navigation";
import GuestMenu from "@/components/guest/GuestMenu";
import { getMenuTemplate } from "@/lib/menu-templates";
import { cn } from "@/lib/utils";
import type { PaymentAccount } from "@/lib/payment-accounts";

interface GuestPageProps {
  params: Promise<{
    hotelSlug: string;
    tableId: string;
  }>;
}

export default async function GuestPage({ params }: GuestPageProps) {
  const { hotelSlug, tableId } = await params;

  const [hotel] = await db
    .select()
    .from(hotels)
    .where(and(eq(hotels.slug, hotelSlug), eq(hotels.status, "approved")))
    .limit(1);

  if (!hotel) return notFound();

  let displayTable: { id: string; tableNumber: string };

  if (tableId === "default") {
    const [firstTable] = await db
      .select()
      .from(tables)
      .where(eq(tables.hotelId, hotel.id))
      .limit(1);

    displayTable = firstTable ?? { id: "default", tableNumber: "Preview" };
  } else {
    const isUuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(tableId);
    if (!isUuid) return notFound();

    const [table] = await db
      .select()
      .from(tables)
      .where(and(eq(tables.id, tableId), eq(tables.hotelId, hotel.id)))
      .limit(1);

    if (!table) return notFound();
    displayTable = table;
  }

  const settings = (hotel.settings as Record<string, unknown>) || {};
  const tpl = getMenuTemplate(settings.menuTemplate);
  const paymentAccounts = Array.isArray(settings.paymentAccounts)
    ? (settings.paymentAccounts as PaymentAccount[])
    : [];

  let hasAssignedWaiter = false;
  if (displayTable.id !== "default") {
    const [assignment] = await db
      .select({ id: tableAssignments.id })
      .from(tableAssignments)
      .where(
        and(
          eq(tableAssignments.hotelId, hotel.id),
          eq(tableAssignments.tableId, displayTable.id),
        ),
      )
      .limit(1);
    hasAssignedWaiter = Boolean(assignment);
  }

  return (
    <div className={cn("min-h-screen", tpl.pageBg)}>
      {/* Menu Masthead */}
      {hotel.bannerUrl ? (
        <div className={cn("relative h-40 md:h-52 overflow-hidden border-b", tpl.headerBorder)}>
          <img
            src={hotel.bannerUrl}
            alt={hotel.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
          <div className="absolute bottom-0 left-0 right-0">
            <div className="max-w-2xl mx-auto px-5 pb-5 flex items-end justify-between gap-4">
              <div className="flex items-center gap-3.5">
                {hotel.logoUrl && (
                  <div className="w-12 h-12 bg-white rounded-xl p-1.5 border border-stone-200 shrink-0">
                    <img
                      src={hotel.logoUrl}
                      alt={hotel.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                )}
                <div>
                  <h1 className="text-2xl font-bold text-white tracking-tight leading-tight">
                    {hotel.name}
                  </h1>
                  <span className="inline-flex items-center gap-1.5 mt-1.5 bg-white/15 backdrop-blur-sm text-white px-2.5 py-0.5 rounded-md text-[11px] font-semibold tracking-wide">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    Table {displayTable.tableNumber}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <header className={cn("border-b", tpl.headerBg, tpl.headerBorder)}>
          <div className="max-w-2xl mx-auto px-5 py-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {hotel.logoUrl && (
                <div className="w-11 h-11 bg-white rounded-xl p-1.5 border border-stone-200 shrink-0">
                  <img
                    src={hotel.logoUrl}
                    alt={hotel.name}
                    className="w-full h-full object-contain"
                  />
                </div>
              )}
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.25em] opacity-60">
                  Food Menu
                </p>
                <h1 className="text-xl md:text-2xl font-bold tracking-tight truncate">
                  {hotel.name}
                </h1>
              </div>
            </div>
            <span className={cn("inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0", tpl.badgeClass)}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              Table {displayTable.tableNumber}
            </span>
          </div>
        </header>
      )}

      {/* Menu Content */}
      <main className="max-w-2xl mx-auto px-4">
        <GuestMenu
          hotelId={hotel.id}
          hotelSlug={hotel.slug}
          tableId={displayTable.id}
          hotelName={hotel.name}
          templateId={tpl.id}
          hasAssignedWaiter={hasAssignedWaiter}
          paymentAccounts={paymentAccounts}
        />
      </main>

      {/* Footer */}
      <footer className={cn("py-8 text-center border-t mt-10", tpl.headerBorder)}>
        <p className="text-[10px] font-semibold uppercase tracking-[0.25em] opacity-40">
          Powered by Tona
        </p>
      </footer>
    </div>
  );
}
