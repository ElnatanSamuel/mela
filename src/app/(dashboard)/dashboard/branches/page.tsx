"use client";

import { useQuery } from "@tanstack/react-query";
import BranchManager from "@/components/dashboard/BranchManager";
import { fetchJson } from "@/lib/fetch-json";

export default function BranchesPage() {
  const { data: authInfo } = useQuery({
    queryKey: ["auth-me"],
    queryFn: () => fetchJson("/api/auth/me"),
  });

  const currentHotelId = authInfo?.hotelId;

  // Get the parent hotel ID to list all branches
  const { data: branchData } = useQuery({
    queryKey: ["branches-parent", currentHotelId],
    queryFn: () => (currentHotelId ? fetchJson(`/api/hotels/${currentHotelId}/branches`) : null),
    enabled: !!currentHotelId,
  });

  const hotelId = branchData?.parent?.id || currentHotelId;

  if (!hotelId) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-sm font-bold text-muted-foreground">Loading...</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <BranchManager hotelId={hotelId} currentHotelId={currentHotelId} />
    </div>
  );
}
