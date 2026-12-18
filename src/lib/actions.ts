"use server";

import crypto from "crypto";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { hotelUsers, hotels, systemSettings, subscriptionPlans, subscriptionInvoices } from "@/db/schema";
import { getUserRole } from "./auth-utils";
import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { or } from "drizzle-orm";
import { supabaseAdmin } from "./supabase-admin";
import { logAudit } from "./audit";
import { uploadHotelAsset, uploadBusinessLicense } from "./storage";
import { hashPin } from "./kitchen-auth";

async function requirePlatformAdmin() {
  const roleInfo = await getUserRole();
  if (!roleInfo || roleInfo.role !== "platform_admin") {
    throw new Error("Forbidden: platform_admin required");
  }
  return roleInfo;
}

async function requireHotelAdminOrPlatformAdmin(hotelId: string | null) {
  const roleInfo = await getUserRole();
  if (!roleInfo) throw new Error("Unauthorized");
  if (roleInfo.role === "platform_admin") return roleInfo;
  if (
    hotelId &&
    roleInfo.hotelId === hotelId &&
    ["owner", "manager"].includes(roleInfo.role)
  ) {
    return roleInfo;
  }
  throw new Error("Forbidden");
}

// --- Storage Utilities ---
async function uploadToStorage(file: File, path: string) {
  if (!file || file.size === 0) return null;
  return uploadHotelAsset(file, path);
}

// --- Auth Actions ---
export async function signOut() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) {
          return cookieStore.get(name)?.value;
        },
        set(name: string, value: string, options: CookieOptions) {
          cookieStore.set({ name, value, ...options });
        },
        remove(name: string, options: CookieOptions) {
          cookieStore.set({ name, value: "", ...options });
        },
      },
    }
  );

  await supabase.auth.signOut();
  redirect("/auth/login");
}

// --- Hotel Actions ---
export async function createHotel(formData: FormData) {
    await requirePlatformAdmin();
    const name = formData.get('name') as string;
    const slug = formData.get('slug') as string;
    const location = formData.get('location') as string;
    const phone = formData.get('phone') as string;
    const vatNumber = formData.get('vatNumber') as string;
    const vatRate = parseFloat(formData.get('vatRate') as string || "0.15");
    const serviceChargeRate = parseFloat(formData.get('serviceChargeRate') as string || "0.10");

    // Files
    const logoFile = formData.get('logoFile') as File;
    const bannerFile = formData.get('bannerFile') as File;
    const businessLicenseFile = formData.get('businessLicenseFile') as File | null;

    // Admin Credentials & Applicant
    const applicantName = (formData.get('applicantName') as string | null)?.trim() || null;
    const adminEmail = formData.get('adminEmail') as string;
    const adminPassword = formData.get('adminPassword') as string;
    const businessLicenseNumber = (formData.get('businessLicenseNumber') as string | null)?.trim() || null;
    const rawPlanId = (formData.get('subscriptionPlanId') as string | null)?.trim() || null;
    let resolvedPlanName = (formData.get('subscriptionPlan') as string | null)?.trim() || 'Standard';

    if (rawPlanId) {
        const [plan] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.id, rawPlanId)).limit(1);
        if (plan) resolvedPlanName = plan.name;
    }

    if (!name || !slug) throw new Error("Name and Slug are required");
    if (!adminEmail || !adminPassword) throw new Error("Owner credentials (email/password) are required");

    // 1. Upload Assets
    const logoUrl = await uploadToStorage(logoFile, 'logos');
    const bannerUrl = await uploadToStorage(bannerFile, 'banners');
    const businessLicenseUrl = businessLicenseFile && businessLicenseFile.size > 0
        ? await uploadBusinessLicense(businessLicenseFile)
        : null;

    // 2. Create the Hotel
    const [newHotel] = await db.insert(hotels).values({
        name,
        slug: slug.toLowerCase().trim().replace(/\s+/g, '-'),
        location,
        phone,
        logoUrl,
        bannerUrl,
        vatNumber,
        businessLicenseNumber,
        businessLicenseUrl,
        applicantName,
        applicantEmail: adminEmail.trim().toLowerCase(),
        subscriptionPlan: resolvedPlanName,
        subscriptionPlanId: rawPlanId,
        subscriptionExpiresAt: formData.get('subscriptionExpiresAt') ? new Date(formData.get('subscriptionExpiresAt') as string) : null,
        settings: {
            vatRate,
            serviceChargeRate,
            kitchenPin: hashPin(String(crypto.randomInt(100000, 1000000))),
            clockPin: hashPin(String(crypto.randomInt(100000, 1000000))),
        }
    }).returning();

    await logAudit({
        hotelId: newHotel.id,
        userId: null,
        action: 'ONBOARD_HOTEL',
        entityType: 'hotel',
        entityId: newHotel.id,
        newData: newHotel,
    });

    // 3. Create the Owner
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: adminEmail,
        password: adminPassword,
        email_confirm: true,
        user_metadata: { hotelId: newHotel.id, role: 'owner', full_name: applicantName || undefined }
    });

    if (authError) throw new Error(`Auth creation failed: ${authError.message}`);

    await db.insert(hotelUsers).values({
        userId: authData.user.id,
        hotelId: newHotel.id,
        name: applicantName,
        role: 'owner'
    });

    revalidatePath('/admin/hotels');
    revalidatePath('/admin');
    return;
}

export async function updateHotel(id: string, formData: FormData) {
    const caller = await requireHotelAdminOrPlatformAdmin(id);

    const [existingHotel] = await db.select().from(hotels).where(eq(hotels.id, id));
    if (!existingHotel) throw new Error("Hotel not found");

    const hasName = formData.has('name');
    const name = hasName ? (formData.get('name') as string) : existingHotel.name;
    if (!name) throw new Error("Name is required");

    const location = formData.has('location') ? (formData.get('location') as string) : existingHotel.location;
    const phone = formData.has('phone') ? (formData.get('phone') as string) : existingHotel.phone;
    const vatNumber = formData.has('vatNumber') ? (formData.get('vatNumber') as string) : existingHotel.vatNumber;

    const existingSettings = (existingHotel.settings as Record<string, any>) || {};
    const vatRate = formData.has('vatRate')
      ? parseFloat((formData.get('vatRate') as string) || "0.15")
      : (existingSettings.vatRate ?? 0.15);
    const serviceChargeRate = formData.has('serviceChargeRate')
      ? parseFloat((formData.get('serviceChargeRate') as string) || "0.10")
      : (existingSettings.serviceChargeRate ?? 0.10);
    const rawKitchenPin = (formData.get('kitchenPin') as string | null)?.trim() || "";
    const rawClockPin = (formData.get('clockPin') as string | null)?.trim() || "";
    if (rawKitchenPin && !/^\d{4,6}$/.test(rawKitchenPin)) {
      throw new Error("Kitchen PIN must be 4-6 digits");
    }
    if (rawClockPin && !/^\d{4,6}$/.test(rawClockPin)) {
      throw new Error("Clock PIN must be 4-6 digits");
    }
    const kitchenPin = rawKitchenPin ? hashPin(rawKitchenPin) : existingSettings.kitchenPin;
    const clockPin = rawClockPin ? hashPin(rawClockPin) : existingSettings.clockPin;

    const logoFile = formData.get('logoFile') as File | null;
    const bannerFile = formData.get('bannerFile') as File | null;
    const logoUrlInput = formData.get('logoUrlInput') as string | null;
    const bannerUrlInput = formData.get('bannerUrlInput') as string | null;

    // 1. Resolve Logo (URL input has priority if changed, otherwise File, otherwise keep old)
    let finalLogoUrl = formData.has('logoUrlInput') ? (logoUrlInput || null) : existingHotel.logoUrl;
    if (logoFile && logoFile.size > 0) {
        finalLogoUrl = await uploadToStorage(logoFile, 'logos');
    }

    // 2. Resolve Banner
    let finalBannerUrl = formData.has('bannerUrlInput') ? (bannerUrlInput || null) : existingHotel.bannerUrl;
    if (bannerFile && bannerFile.size > 0) {
        finalBannerUrl = await uploadToStorage(bannerFile, 'banners');
    }

    const planId = formData.get('subscriptionPlanId') as string | null;
    const expiresAt = formData.get('subscriptionExpiresAt') as string | null;
    const businessLicenseFile = formData.get('businessLicenseFile') as File | null;
    const businessLicenseNumber = formData.has('businessLicenseNumber')
      ? ((formData.get('businessLicenseNumber') as string | null)?.trim() || null)
      : existingHotel.businessLicenseNumber;
    const applicantName = formData.has('applicantName')
      ? ((formData.get('applicantName') as string | null)?.trim() || null)
      : existingHotel.applicantName;
    const applicantEmail = formData.has('applicantEmail')
      ? ((formData.get('applicantEmail') as string | null)?.trim().toLowerCase() || null)
      : existingHotel.applicantEmail;

    let resolvedPlanName = (formData.get('subscriptionPlan') as string) || existingHotel.subscriptionPlan || 'Standard';
    if (planId && planId.trim() !== "") {
      const [plan] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.id, planId.trim())).limit(1);
      if (plan) resolvedPlanName = plan.name;
    }

    const finalLicenseUrl = businessLicenseFile && businessLicenseFile.size > 0
      ? await uploadBusinessLicense(businessLicenseFile)
      : existingHotel.businessLicenseUrl;

    const isPlatformAdmin = caller.role === "platform_admin";
    const updateData: any = {
        name,
        location,
        phone,
        vatNumber,
        businessLicenseNumber,
        businessLicenseUrl: finalLicenseUrl,
        applicantName,
        applicantEmail,
        ...(isPlatformAdmin && {
            subscriptionPlan: resolvedPlanName,
            subscriptionPlanId: formData.has('subscriptionPlanId')
              ? (planId && planId.trim() !== "" ? planId : null)
              : existingHotel.subscriptionPlanId,
            subscriptionExpiresAt: formData.has('subscriptionExpiresAt')
              ? (expiresAt && expiresAt.trim() !== "" ? new Date(expiresAt) : null)
              : existingHotel.subscriptionExpiresAt,
        }),
        settings: {
            ...existingSettings,
            vatRate,
            serviceChargeRate,
            ...(kitchenPin !== undefined && { kitchenPin }),
            ...(clockPin !== undefined && { clockPin }),
        },
        updatedAt: new Date(),
    };

    if (finalLogoUrl !== undefined) updateData.logoUrl = finalLogoUrl;
    if (finalBannerUrl !== undefined) updateData.bannerUrl = finalBannerUrl;

    const [updatedHotel] = await db.update(hotels)
        .set(updateData)
        .where(eq(hotels.id, id))
        .returning();

    await logAudit({
        hotelId: id,
        userId: null,
        action: 'UPDATE_HOTEL_CONFIG',
        entityType: 'hotel',
        entityId: id,
        oldData: existingHotel,
        newData: updatedHotel,
    });

    revalidatePath('/dashboard/settings');
    revalidatePath('/admin/hotels');
    revalidatePath(`/admin/hotels/${id}`);
    revalidatePath('/admin');
    return;
}

export async function deleteHotel(id: string) {
    await requirePlatformAdmin();
    await db.delete(hotels).where(eq(hotels.id, id));

    await logAudit({
        hotelId: id,
        userId: null,
        action: 'DECOMMISSION_HOTEL',
        entityType: 'hotel',
        entityId: id,
    });

    revalidatePath('/admin/hotels');
    revalidatePath('/admin');
    return;
}

// --- User/Staff Actions ---
export async function deleteUser(id: string, userId: string, hotelId?: string) {
    await requirePlatformAdmin();
    await db.delete(hotelUsers).where(eq(hotelUsers.id, id));
    const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (error) console.error("⚠️ Failed to delete user from Supabase:", error.message);
    
    revalidatePath('/admin/users');
    if (hotelId) revalidatePath(`/admin/hotels/${hotelId}`);
    revalidatePath('/admin');
    return;
}

export async function createStaff(formData: FormData) {
    const rawEmail = (formData.get('email') as string | null)?.trim() || '';
    const name = (formData.get('name') as string | null)?.trim() || '';
    const role = formData.get('role') as any; 
    const hotelId = formData.get('hotelId') as string || null;
    const caller = await requireHotelAdminOrPlatformAdmin(hotelId);
    let pin = formData.get('pin') as string;
    const rawPayType = (formData.get('payType') as string | null)?.trim();
    const payType: 'hourly' | 'monthly' = rawPayType === 'monthly' ? 'monthly' : 'hourly';
    const parsedRate = parseFloat((formData.get('payRate') as string | null) || '0');
    const payRate = Number.isFinite(parsedRate) && parsedRate >= 0 ? parsedRate.toFixed(2) : '0.00';

    const allowedStaffRoles = ['manager', 'waiter', 'chef', 'kitchen', 'biller', 'busboy', 'cleaner'];
    if (caller.role === 'owner' || caller.role === 'platform_admin') allowedStaffRoles.push('owner');
    if (caller.role === 'platform_admin') allowedStaffRoles.push('platform_admin');

    if (!role || !allowedStaffRoles.includes(role)) {
      throw new Error("Invalid or forbidden role");
    }
    if (!rawEmail && !name) throw new Error("Name or Email is required");

    const email = rawEmail || `staff-${crypto.randomBytes(6).toString("hex")}@staff.tona.local`;

    // Auto-generate unique PIN if not provided, or validate provided PIN
    let finalPin = pin ? pin.trim() : "";
    if (!finalPin) {
      for (let i = 0; i < 10; i++) {
        const candidate = String(crypto.randomInt(1000, 10000));
        if (!hotelId) {
          finalPin = candidate;
          break;
        }
        const [dup] = await db
          .select({ id: hotelUsers.id })
          .from(hotelUsers)
          .where(and(eq(hotelUsers.hotelId, hotelId), or(eq(hotelUsers.pin, hashPin(candidate)), eq(hotelUsers.pin, candidate))))
          .limit(1);
        if (!dup) {
          finalPin = candidate;
          break;
        }
      }
      if (!finalPin) throw new Error("Could not generate a unique PIN. Please enter one manually.");
    } else {
      if (!/^\d{4,6}$/.test(finalPin)) {
        throw new Error("PIN must be 4-6 digits");
      }
      if (hotelId) {
        const [dup] = await db
          .select({ id: hotelUsers.id })
          .from(hotelUsers)
          .where(and(eq(hotelUsers.hotelId, hotelId), or(eq(hotelUsers.pin, hashPin(finalPin)), eq(hotelUsers.pin, finalPin))))
          .limit(1);
        if (dup) throw new Error("Another staff member already uses this PIN");
      }
    }
    pin = finalPin;

    // 1. Generate Secure Random Password
    const tempPassword = crypto.randomBytes(12).toString("base64url") + "!";

    // 2. Create in Auth
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email,
        password: tempPassword,
        email_confirm: true,
        user_metadata: { hotelId, role }
    });

    if (authError) throw new Error(`Staff creation failed: ${authError.message}`);

    const [newStaff] = await db.insert(hotelUsers).values({
        userId: authData.user!.id,
        hotelId: hotelId || null,
        name: name || email.split("@")[0],
        pin: hashPin(pin.trim()),
        role,
        payType,
        payRate,
    }).returning();

    const { pin: _omittedPin, ...safeStaff } = newStaff;
    await logAudit({
        hotelId: hotelId!,
        userId: null,
        action: 'CREATE_STAFF',
        entityType: 'user',
        entityId: authData.user!.id,
        newData: safeStaff,
    });

    revalidatePath('/admin/hotels/[id]', 'page');
    revalidatePath('/admin/users');
    revalidatePath('/admin');
    revalidatePath('/dashboard/staff');
    return;
}

// --- Subscription Actions ---
export async function createSubscriptionPlan(formData: FormData) {
    await requirePlatformAdmin();
    const { subscriptionPlans } = require('@/db/schema');
    
    const [newPlan] = await db.insert(subscriptionPlans).values({
        name: formData.get('name') as string,
        price: formData.get('price') as string,
        billingCycle: formData.get('billingCycle') as any,
        description: formData.get('description') as string,
        features: JSON.parse(formData.get('features') as string || '[]'),
    }).returning();

    await logAudit({
        hotelId: 'PLATFORM',
        userId: null,
        action: 'CREATE_PLAN',
        entityType: 'subscription_plan',
        entityId: newPlan.id,
        newData: newPlan,
    });

    revalidatePath('/admin/subscriptions');
    return;
}

export async function updateSubscriptionPlan(id: string, formData: FormData) {
    await requirePlatformAdmin();
    const name = formData.get('name') as string;
    const price = formData.get('price') as string;
    const billingCycle = formData.get('billingCycle') as any;
    const description = formData.get('description') as string;
    const features = JSON.parse(formData.get('features') as string || '[]');

    const { subscriptionPlans } = require('@/db/schema');
    await db.update(subscriptionPlans)
        .set({ name, price, billingCycle, description, features, updatedAt: new Date() })
        .where(eq(subscriptionPlans.id, id));

    revalidatePath('/admin/subscriptions');
    return;
}

export async function manageHotelSubscription(hotelId: string, action: 'restart' | 'terminate' | 'update_plan', data?: any) {
    await requirePlatformAdmin();
    const updateData: any = { updatedAt: new Date() };

    if (action === 'terminate') {
        await db.update(hotels).set({ 
            subscriptionExpiresAt: new Date(),
            subscriptionStatus: 'cancelled',
            updatedAt: new Date(),
        }).where(eq(hotels.id, hotelId));
        await logAudit({
            hotelId,
            userId: null,
            action: 'TERMINATE_SUBSCRIPTION',
            entityType: 'hotel',
            entityId: hotelId,
        });
    } else if (action === 'restart') {
        const [hotel] = await db.select().from(hotels).where(eq(hotels.id, hotelId)).limit(1);
        let days = 30;
        if (hotel?.subscriptionPlanId) {
            const [plan] = await db.select().from(subscriptionPlans).where(eq(subscriptionPlans.id, hotel.subscriptionPlanId)).limit(1);
            if (plan?.billingCycle === 'yearly') days = 365;
        }
        const expiresAt = new Date();
        expiresAt.setDate(expiresAt.getDate() + days);
        await db.update(hotels).set({ 
            subscriptionExpiresAt: expiresAt,
            subscriptionStatus: 'active',
            updatedAt: new Date(),
        }).where(eq(hotels.id, hotelId));

        await logAudit({
            hotelId,
            userId: null,
            action: 'RESTART_SUBSCRIPTION',
            entityType: 'hotel',
            entityId: hotelId,
            newData: { expiresAt, plan: hotel?.subscriptionPlan },
        });
    } else if (action === 'update_plan') {
        updateData.subscriptionPlanId = data.planId;
        updateData.subscriptionPlan = data.planName;
        updateData.subscriptionStatus = 'active';
        if (data.expiresAt) updateData.subscriptionExpiresAt = new Date(data.expiresAt);
        
        await db.update(hotels)
            .set(updateData)
            .where(eq(hotels.id, hotelId));

        await logAudit({
            hotelId,
            userId: null,
            action: 'UPDATE_SUBSCRIPTION_PLAN',
            entityType: 'hotel',
            entityId: hotelId,
            newData: { planId: data.planId, planName: data.planName, expiresAt: data.expiresAt },
        });
    }

    revalidatePath('/admin/subscriptions');
    revalidatePath(`/admin/hotels/${hotelId}`);
    return;
}

export async function updateSystemSettings(formData: FormData) {
    await requirePlatformAdmin();
    const { systemSettings } = require('@/db/schema');
    
    const [oldSettings] = await db.select().from(systemSettings).limit(1);
    
    const updateData = {
        platformName: (formData.get('platformName') as string) || oldSettings?.platformName || 'Tona',
        supportEmail: (formData.get('supportEmail') as string) ?? oldSettings?.supportEmail ?? null,
        supportPhone: (formData.get('supportPhone') as string) ?? oldSettings?.supportPhone ?? null,
        currency: (formData.get('currency') as string) || oldSettings?.currency || 'ETB',
        trialDays: parseInt(formData.get('trialDays') as string) || 14,
        maintenanceMode: formData.get('maintenanceMode') === 'on',
        allowSelfOnboarding: formData.get('allowSelfOnboarding') === 'on',
        subscriptionPrice: (formData.get('subscriptionPrice') as string) || oldSettings?.subscriptionPrice || '0',
        subscriptionCycle: (formData.get('subscriptionCycle') as string) || oldSettings?.subscriptionCycle || 'monthly',
        globalVatRate: (formData.get('globalVatRate') as string) || oldSettings?.globalVatRate || '0.15',
        globalServiceCharge: (formData.get('globalServiceCharge') as string) || oldSettings?.globalServiceCharge || '0.10',
        logoUrl: (formData.get('logoUrl') as string) ?? oldSettings?.logoUrl ?? null,
        bannerUrl: (formData.get('bannerUrl') as string) ?? oldSettings?.bannerUrl ?? null,
        updatedAt: new Date(),
    };

    const [newSettings] = oldSettings
        ? await db.update(systemSettings)
            .set(updateData)
            .where(eq(systemSettings.id, oldSettings.id))
            .returning()
        : await db.insert(systemSettings)
            .values(updateData)
            .returning();

    await logAudit({
        hotelId: 'PLATFORM',
        userId: null,
        action: 'SAVE_SYSTEM_SETTINGS',
        entityType: 'system_settings',
        entityId: newSettings.id,
        oldData: oldSettings,
        newData: newSettings,
    });

    revalidatePath('/admin/settings');
    return;
}

export async function sendBroadcast(formData: FormData) {
    await requirePlatformAdmin();
    const { broadcastNotifications } = require('@/db/schema');
    
    const title = formData.get('title') as string;
    const message = formData.get('message') as string;
    const type = formData.get('type') as 'info' | 'alert' | 'maintenance';
    const expiresAt = formData.get('expiresAt') ? new Date(formData.get('expiresAt') as string) : null;

    const [newBroadcast] = await db.insert(broadcastNotifications).values({
        title,
        message,
        type,
        expiresAt,
        isActive: true,
    }).returning();

    await logAudit({
        hotelId: 'PLATFORM',
        userId: null,
        action: 'SEND_BROADCAST',
        entityType: 'broadcast_notifications',
        entityId: newBroadcast.id,
        newData: newBroadcast,
    });

    revalidatePath('/admin/notifications');
    return;
}

export async function toggleBroadcast(id: string, isActive: boolean) {
    await requirePlatformAdmin();
    const { broadcastNotifications } = require('@/db/schema');
    
    const [updated] = await db.update(broadcastNotifications)
        .set({ isActive, updatedAt: new Date() })
        .where(eq(broadcastNotifications.id, id))
        .returning();

    await logAudit({
        hotelId: 'PLATFORM',
        userId: null,
        action: 'TOGGLE_BROADCAST',
        entityType: 'broadcast_notifications',
        entityId: id,
        oldData: { isActive: !isActive },
        newData: { isActive },
    });

    revalidatePath('/admin/notifications');
    return;
}

export async function approveCashSubscription(invoiceId: string) {
    await requirePlatformAdmin();
    const [invoice] = await db
        .select()
        .from(subscriptionInvoices)
        .where(eq(subscriptionInvoices.id, invoiceId))
        .limit(1);

    if (!invoice || invoice.status === 'paid') return;

    await db.transaction(async (tx) => {
        await tx.update(subscriptionInvoices)
            .set({
                status: 'paid',
                paidAt: new Date(),
                paymentReference: invoice.paymentReference || 'cash-admin-approved',
            })
            .where(eq(subscriptionInvoices.id, invoice.id));

        await tx.update(hotels)
            .set({
                subscriptionStatus: 'active',
                subscriptionExpiresAt: invoice.periodEnd,
                currentPeriodStart: invoice.periodStart,
                currentPeriodEnd: invoice.periodEnd,
                updatedAt: new Date(),
            })
            .where(eq(hotels.id, invoice.hotelId));
    });

    await logAudit({
        hotelId: invoice.hotelId,
        userId: null,
        action: 'APPROVE_CASH_SUBSCRIPTION',
        entityType: 'subscription_invoice',
        entityId: invoice.id,
        newData: { amount: invoice.amount, periodEnd: invoice.periodEnd },
    });

    revalidatePath('/admin/subscriptions');
    revalidatePath(`/admin/hotels/${invoice.hotelId}`);
}

export async function declineCashSubscription(invoiceId: string) {
    await requirePlatformAdmin();
    const [invoice] = await db
        .select()
        .from(subscriptionInvoices)
        .where(eq(subscriptionInvoices.id, invoiceId))
        .limit(1);

    if (!invoice || invoice.status !== 'pending') return;

    await db.update(subscriptionInvoices)
        .set({
            status: 'failed',
            paymentReference: 'cash-admin-declined',
        })
        .where(eq(subscriptionInvoices.id, invoice.id));

    await logAudit({
        hotelId: invoice.hotelId,
        userId: null,
        action: 'DECLINE_CASH_SUBSCRIPTION',
        entityType: 'subscription_invoice',
        entityId: invoice.id,
        newData: { amount: invoice.amount },
    });

    revalidatePath('/admin/subscriptions');
    revalidatePath(`/admin/hotels/${invoice.hotelId}`);
}
