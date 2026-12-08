const MENU_ITEM_FIELDS = [
  "isAvailable",
  "price",
  "name",
  "nameAm",
  "imageUrl",
  "categoryId",
  "description",
  "descriptionAm",
  "estimatedPrepTime",
  "isSpicy",
  "isVegetarian",
  "isDailySpecial",
  "hasModifiers",
  "status",
  "tags",
] as const;

export const MANAGER_ROLES = ["owner", "manager", "platform_admin"] as const;

export function canManageHotelResources(role: string | null | undefined): boolean {
  return !!role && (MANAGER_ROLES as readonly string[]).includes(role);
}

/** Whitelists and validates menu item fields for create/update routes. */
export function sanitizeMenuItemInput(
  body: Record<string, unknown>,
  { partial }: { partial: boolean },
): { data?: Record<string, unknown>; error?: string } {
  const data: Record<string, unknown> = {};
  for (const key of MENU_ITEM_FIELDS) {
    if (body[key] !== undefined) data[key] = body[key];
  }

  if (!partial || data.name !== undefined) {
    if (typeof data.name !== "string" || !data.name.trim()) {
      return { error: "Item name is required" };
    }
    data.name = data.name.trim();
  }

  if (!partial || data.price !== undefined) {
    const num = Number(data.price);
    if (data.price === "" || data.price === null || !Number.isFinite(num) || num < 0) {
      return { error: "Price must be a non-negative number" };
    }
    data.price = num.toFixed(2);
  }

  if (!partial && (typeof data.categoryId !== "string" || !data.categoryId.trim())) {
    return { error: "Category is required" };
  }

  if (data.estimatedPrepTime !== undefined) {
    if (data.estimatedPrepTime === "" || data.estimatedPrepTime === null) {
      data.estimatedPrepTime = null;
    } else {
      const prep = Number(data.estimatedPrepTime);
      if (!Number.isInteger(prep) || prep < 0) {
        return { error: "Prep time must be a non-negative integer" };
      }
      data.estimatedPrepTime = prep;
    }
  }

  return { data };
}
