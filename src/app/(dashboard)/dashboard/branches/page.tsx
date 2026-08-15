"use client";

import { useQuery } from "@tanstack/react-query";
import BranchManager from "@/components/dashboard/BranchManager";

export default function BranchesPage() {
  const { data: authInfo } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/debug");
      return res.json();
    },
  });

  const currentHotelId = authInfo?.role?.hotelId;

  // Get the parent hotel ID to list all branches
  const { data: branchData } = useQuery({
    queryKey: ["branches-parent", currentHotelId],
    queryFn: async () => {
      if (!currentHotelId) return null;
      const res = await fetch(`/api/hotels/${currentHotelId}/branches`);
      return res.json();
    },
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
