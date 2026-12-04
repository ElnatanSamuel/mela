import { redirect } from "next/navigation";
import { getUserRole } from "@/lib/auth-utils";
import PromoCodeManager from "@/components/dashboard/PromoCodeManager";

export default async function PromosPage() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) redirect("/auth/login");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Promo Codes
        </h2>
        <p className="text-xs text-muted-foreground mt-0.5">
          Create and manage discount codes.
        </p>
      </div>
      <PromoCodeManager />
    </div>
  );
}
