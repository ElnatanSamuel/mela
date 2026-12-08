import { cookies } from "next/headers";
import { AlertCircle } from "lucide-react";
import { verifyKitchenSessionToken } from "@/lib/kitchen-auth";
import {
  resolveHotelByToken,
  getWaiterBoardData,
  verifyActiveHotelStaff,
} from "@/lib/waiter-data";
import {
  WaiterBoardClient,
  type Order,
  type ServiceRequest,
  type StaffSession,
} from "./WaiterBoardClient";

export const dynamic = "force-dynamic";

export default async function WaiterTokenPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("kitchen-session")?.value;

  const [hotel, kitchenSession] = await Promise.all([
    resolveHotelByToken(token),
    verifyKitchenSessionToken(sessionCookie),
  ]);

  if (!hotel) {
    return (
      <div className="min-h-dvh bg-background flex items-center justify-center p-6">
        <div className="text-center space-y-4">
          <div className="w-20 h-20 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto">
            <AlertCircle className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-xl font-black uppercase tracking-tight text-foreground">
            Link Invalid
          </h2>
          <p className="text-xs text-muted-foreground font-bold uppercase tracking-widest">
            This waiter link is invalid or revoked
          </p>
        </div>
      </div>
    );
  }

  let initialSession: StaffSession | null = null;
  let initialOrders: Order[] = [];
  let initialRequests: ServiceRequest[] = [];

  if (
    kitchenSession &&
    kitchenSession.userId &&
    kitchenSession.hotelId === hotel.id
  ) {
    const isActiveStaff = await verifyActiveHotelStaff(
      hotel.id,
      kitchenSession.userId
    );
    if (isActiveStaff) {
      const role = kitchenSession.role || "waiter";
      const boardData = await getWaiterBoardData({
        hotelId: hotel.id,
        settings: hotel.settings,
        role,
        userId: kitchenSession.userId,
      });

      initialSession = {
        userId: kitchenSession.userId,
        name: kitchenSession.staffName || "Waiter",
        role,
        hotelId: hotel.id,
        hotelName: hotel.name,
        assignmentEnabled: boardData.assignmentEnabled,
        assignedTableIds: boardData.assignedTableIds,
      };
      initialOrders = boardData.orders as Order[];
      initialRequests = boardData.requests as ServiceRequest[];
    }
  }

  return (
    <WaiterBoardClient
      token={token}
      initialHotel={{ id: hotel.id, name: hotel.name, slug: hotel.slug }}
      initialSession={initialSession}
      initialOrders={initialOrders}
      initialRequests={initialRequests}
    />
  );
}
