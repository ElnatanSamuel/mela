import { cache } from "react";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import { db } from "@/db";
import { hotelUsers, hotels } from "@/db/schema";
import { eq, sql } from "drizzle-orm";

const BRANCH_COOKIE = "mela-branch";

export async function getSession() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
      },
    }
  );

  return supabase.auth.getUser();
}

export const getUserRoleResult = cache(async () => {
  const session = await getSession();
  const user = session?.data?.user;

  if (!user) {
    return { roleInfo: null, dbError: false };
  }

  try {
    // Check for branch override cookie
    const cookieStore = await cookies();
    const branchId = cookieStore.get(BRANCH_COOKIE)?.value;

    const results = await db
      .select({
        userId: hotelUsers.userId,
        role: hotelUsers.role,
        hotelId: hotelUsers.hotelId,
        hotelName: hotels.name,
        hotelStatus: hotels.status,
        email: sql<string>`${user.email}`,
      })
      .from(hotelUsers)
      .leftJoin(hotels, eq(hotels.id, hotelUsers.hotelId))
      .where(eq(hotelUsers.userId, user.id))
      .orderBy(sql`CASE WHEN ${hotelUsers.role} = 'platform_admin' THEN 0 
                        WHEN ${hotelUsers.role} = 'owner' THEN 1 
                        WHEN ${hotelUsers.role} = 'manager' THEN 2 
                        ELSE 3 END`);

    if (!results || results.length === 0) {
      return { roleInfo: null, dbError: false };
    }

    // If branch cookie is set, find that membership
    if (branchId) {
      const branchMatch = results.find((r) => r.hotelId === branchId);
      if (branchMatch) {
        return { roleInfo: { ...branchMatch, email: user.email || "" }, dbError: false };
      }
    }

    return { roleInfo: { ...results[0], email: user.email || "" }, dbError: false };
  } catch (error) {
    console.error("getUserRole DB query failed:", error);
    return { roleInfo: null, dbError: true };
  }
});

export const getUserRole = cache(async () => {
  const { roleInfo } = await getUserRoleResult();
  return roleInfo;
});

export async function isHotelAdmin() {
  const roleInfo = await getUserRole();
  return roleInfo?.role === 'owner' || roleInfo?.role === 'manager';
}
