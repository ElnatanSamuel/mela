import React from "react";
export const dynamic = 'force-dynamic';

import { db } from "@/db";
import { hotels } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getUserRole } from "@/lib/auth-utils";
import { notFound } from "next/navigation";
import {
  Building2,
  Image as ImageIcon,
  ShieldCheck,
  Save,
  Info,
  Calculator,
} from "lucide-react";
import { updateHotel } from "@/lib/actions";
import SubmitButton from "@/components/common/SubmitButton";
import ReceiptSettings from "@/components/dashboard/ReceiptSettings";
import ActiveSessions from "@/components/dashboard/ActiveSessions";
import SettingsToggles from "@/components/dashboard/SettingsToggles";
import { ClockLinkManager } from "@/components/dashboard/ClockLinkManager";
import SettingsTabs from "@/components/dashboard/SettingsTabs";
import PaymentAccountsManager from "@/components/dashboard/PaymentAccountsManager";
import type { PaymentAccount } from "@/lib/payment-accounts";

const inputClass =
  "w-full px-3.5 py-2.5 border border-border rounded-lg text-sm font-medium focus:outline-none focus:border-primary bg-background text-foreground";

const labelClass = "text-xs font-semibold text-foreground";

const submitBtnClass =
  "px-8 py-3.5 bg-primary text-primary-foreground rounded-xl text-xs font-bold uppercase tracking-widest hover:opacity-90 shadow-none gap-2.5";

export default async function ManagerSettingsPage() {
  const roleInfo = await getUserRole();
  if (!roleInfo || !roleInfo.hotelId) notFound();

  const [hotel] = await db.select().from(hotels).where(eq(hotels.id, roleInfo.hotelId));
  if (!hotel) notFound();

  const settings = (hotel.settings as any) || { vatRate: 0.15, serviceChargeRate: 0.10 };

  const generalTab = (
    <form action={updateHotel.bind(null, hotel.id)} className="space-y-6">
      {/* Logo & Banner */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border">
          <div className="p-2 bg-muted rounded-lg">
            <ImageIcon className="w-4 h-4 text-foreground" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Logo &amp; Banner</h3>
            <p className="text-xs text-muted-foreground">Images shown on your digital menu and receipts</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="border border-border rounded-lg p-4 bg-muted/40 space-y-3">
            <p className="text-xs font-semibold text-foreground">Hotel Logo</p>
            <div className="flex items-center justify-center p-3 bg-background border border-border rounded-lg h-28">
              {hotel.logoUrl ? (
                <img src={hotel.logoUrl} alt="Logo" className="max-h-full max-w-full object-contain rounded" />
              ) : (
                <Building2 className="w-10 h-10 text-muted-foreground/30" />
              )}
            </div>
            <div className="space-y-2.5">
              <div className="space-y-1.5">
                <label className={labelClass}>Image URL</label>
                <input
                  name="logoUrlInput"
                  placeholder="https://..."
                  defaultValue={hotel.logoUrl || ""}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>Or Upload File</label>
                <input
                  type="file"
                  name="logoFile"
                  className="w-full text-xs text-muted-foreground cursor-pointer file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-border file:text-xs file:font-medium file:bg-background file:text-foreground hover:file:bg-muted"
                />
              </div>
            </div>
          </div>

          <div className="border border-border rounded-lg p-4 bg-muted/40 space-y-3">
            <p className="text-xs font-semibold text-foreground">Hero Banner</p>
            <div className="flex items-center justify-center bg-background border border-border rounded-lg h-28 overflow-hidden">
              {hotel.bannerUrl ? (
                <img src={hotel.bannerUrl} alt="Banner" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-10 h-10 text-muted-foreground/30" />
              )}
            </div>
            <div className="space-y-2.5">
              <div className="space-y-1.5">
                <label className={labelClass}>Image URL</label>
                <input
                  name="bannerUrlInput"
                  placeholder="https://..."
                  defaultValue={hotel.bannerUrl || ""}
                  className={inputClass}
                />
              </div>
              <div className="space-y-1.5">
                <label className={labelClass}>Or Upload File</label>
                <input
                  type="file"
                  name="bannerFile"
                  className="w-full text-xs text-muted-foreground cursor-pointer file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border file:border-border file:text-xs file:font-medium file:bg-background file:text-foreground hover:file:bg-muted"
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* General */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border">
          <div className="p-2 bg-muted rounded-lg">
            <Info className="w-4 h-4 text-foreground" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Hotel Details</h3>
            <p className="text-xs text-muted-foreground">Name, phone, and location</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className={labelClass}>Hotel Name</label>
            <input name="name" defaultValue={hotel.name} className={inputClass} />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>Phone</label>
            <input name="phone" defaultValue={hotel.phone || ""} className={inputClass} />
          </div>
          <div className="sm:col-span-2 space-y-1.5">
            <label className={labelClass}>Location</label>
            <input name="location" defaultValue={hotel.location || ""} className={inputClass} />
          </div>
        </div>
      </div>

      {/* Financial Info */}
      <div className="bg-card border border-border rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-2.5 pb-3 border-b border-border">
          <div className="p-2 bg-muted rounded-lg">
            <Calculator className="w-4 h-4 text-foreground" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">Financial Info</h3>
            <p className="text-xs text-muted-foreground">Tax and service charge rates</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label className={labelClass}>VAT Number</label>
            <input name="vatNumber" defaultValue={hotel.vatNumber || ""} className={inputClass} />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>VAT Rate (e.g. 0.15)</label>
            <input
              name="vatRate"
              type="number"
              step="0.01"
              defaultValue={settings.vatRate}
              className={inputClass}
            />
          </div>
          <div className="space-y-1.5">
            <label className={labelClass}>Service Charge (e.g. 0.10)</label>
            <input
              name="serviceChargeRate"
              type="number"
              step="0.01"
              defaultValue={settings.serviceChargeRate}
              className={inputClass}
            />
          </div>
        </div>

        <input type="hidden" name="subscriptionPlan" value={hotel.subscriptionPlan} />
        <input type="hidden" name="subscriptionPlanId" value={hotel.subscriptionPlanId || ""} />
        <input type="hidden" name="subscriptionExpiresAt" value={hotel.subscriptionExpiresAt?.toISOString() || ""} />
      </div>

      <div className="flex justify-end">
        <SubmitButton loadingText="Saving..." className={submitBtnClass}>
          <Save className="w-4 h-4" />
          Save Changes
        </SubmitButton>
      </div>
    </form>
  );

  const operationsTab = (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-6 space-y-6">
        <SettingsToggles hotelId={hotel.id} settings={settings} />

        {/* Access PINs */}
        <form
          action={updateHotel.bind(null, hotel.id)}
          className="bg-card border border-border rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-border">
            <div className="p-2 bg-muted rounded-lg">
              <ShieldCheck className="w-4 h-4 text-foreground" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Access PINs</h3>
              <p className="text-xs text-muted-foreground">Clock in and kitchen display PINs</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className={labelClass}>Clock In PIN</label>
              <input
                name="clockPin"
                type="password"
                maxLength={6}
                defaultValue=""
                placeholder={settings.clockPin ? "PIN set (enter new to change)" : "Set 4-6 digit PIN"}
                className={`${inputClass} font-mono tracking-[0.4em]`}
              />
            </div>
            <div className="space-y-1.5">
              <label className={labelClass}>Kitchen Display PIN</label>
              <input
                name="kitchenPin"
                type="password"
                maxLength={6}
                defaultValue=""
                placeholder={settings.kitchenPin ? "PIN set (enter new to change)" : "Set 4-6 digit PIN"}
                className={`${inputClass} font-mono tracking-[0.4em]`}
              />
            </div>
          </div>

          <input type="hidden" name="vatRate" value={settings.vatRate} />
          <input type="hidden" name="serviceChargeRate" value={settings.serviceChargeRate} />
          <input type="hidden" name="subscriptionPlan" value={hotel.subscriptionPlan} />
          <input type="hidden" name="subscriptionPlanId" value={hotel.subscriptionPlanId || ""} />
          <input type="hidden" name="subscriptionExpiresAt" value={hotel.subscriptionExpiresAt?.toISOString() || ""} />

          <div className="flex justify-end">
            <SubmitButton loadingText="Saving..." className={submitBtnClass}>
              <Save className="w-4 h-4" />
              Save PINs
            </SubmitButton>
          </div>
        </form>
      </div>

      <div className="lg:col-span-6">
        <ClockLinkManager
          hotelSlug={hotel.slug || hotel.name.toLowerCase().replace(/\s+/g, "-")}
          hotelName={hotel.name}
          clockToken={hotel.clockToken}
          kitchenToken={hotel.kitchenToken}
          waiterToken={hotel.kitchenToken}
        />
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Settings
        </h2>
        <p className="text-muted-foreground text-xs mt-0.5">
          Update your hotel details, order flow, access PINs, and receipts
        </p>
      </div>

      <SettingsTabs
        general={generalTab}
        operations={operationsTab}
        payments={
          <PaymentAccountsManager
            initialAccounts={
              Array.isArray(settings.paymentAccounts)
                ? (settings.paymentAccounts as PaymentAccount[])
                : []
            }
          />
        }
        receipts={<ReceiptSettings />}
        security={<ActiveSessions />}
      />
    </div>
  );
}
