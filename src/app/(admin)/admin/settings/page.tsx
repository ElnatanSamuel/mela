import React from "react";
export const dynamic = 'force-dynamic';

import { db } from "@/db";
import { systemSettings } from "@/db/schema";
import { 
  Globe, 
  Mail, 
  Info, 
  Percent,
  Phone,
  Coins,
  Calendar,
} from "lucide-react";
import { updateSystemSettings } from "@/lib/actions";
import { SettingsForm, SettingsSubmitButton } from "./SettingsForm";

export default async function SettingsPage() {
  const [settings] = await db.select().from(systemSettings).limit(1);

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <div>
        <h2 className="text-xl font-bold text-foreground tracking-tight">
          Platform Settings
        </h2>
        <p className="text-muted-foreground text-xs mt-0.5">
          Configure system-wide defaults, billing rules, and platform access
        </p>
      </div>

      <SettingsForm action={updateSystemSettings}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <div className="bg-card border border-border rounded-xl p-6 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-border">
                <div className="p-2 bg-muted rounded-lg">
                  <Globe className="w-4 h-4 text-foreground" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Brand</h3>
                  <p className="text-xs text-muted-foreground">Platform identity and default currency</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Platform Name</label>
                  <input
                    name="platformName"
                    defaultValue={settings?.platformName}
                    required
                    className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm font-medium focus:outline-none focus:border-primary bg-background text-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Currency</label>
                  <div className="relative">
                    <Coins className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      name="currency"
                      defaultValue={settings?.currency || "ETB"}
                      className="w-full pl-10 pr-3.5 py-2.5 border border-border rounded-lg text-sm font-medium uppercase focus:outline-none focus:border-primary bg-background text-foreground"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-6 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-border">
                <div className="p-2 bg-muted rounded-lg">
                  <Mail className="w-4 h-4 text-foreground" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Support</h3>
                  <p className="text-xs text-muted-foreground">Contact details shown to hotels</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Support Email</label>
                  <input
                    name="supportEmail"
                    defaultValue={settings?.supportEmail || ""}
                    type="email"
                    placeholder="support@example.com"
                    className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-background text-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Support Phone</label>
                  <div className="relative">
                    <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      name="supportPhone"
                      defaultValue={settings?.supportPhone || ""}
                      placeholder="+251..."
                      className="w-full pl-10 pr-3.5 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-background text-foreground"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-6 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-border">
                <div className="p-2 bg-muted rounded-lg">
                  <Percent className="w-4 h-4 text-foreground" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Default Tax &amp; Service Rates</h3>
                  <p className="text-xs text-muted-foreground">Fallback rates for newly onboarded hotels</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">VAT Rate (e.g. 0.15)</label>
                  <input
                    name="globalVatRate"
                    step="0.01"
                    type="number"
                    defaultValue={settings?.globalVatRate}
                    className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-background text-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Service Charge (e.g. 0.10)</label>
                  <input
                    name="globalServiceCharge"
                    step="0.01"
                    type="number"
                    defaultValue={settings?.globalServiceCharge}
                    className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-background text-foreground"
                  />
                </div>
              </div>
            </div>

            <div className="bg-card border border-border rounded-xl p-6 shadow-xs space-y-5">
              <div className="flex items-center gap-2.5 pb-3 border-b border-border">
                <div className="p-2 bg-muted rounded-lg">
                  <Coins className="w-4 h-4 text-foreground" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Subscription Defaults</h3>
                  <p className="text-xs text-muted-foreground">Default pricing, billing cycle, and trial length</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Service Price (ETB)</label>
                  <input
                    name="subscriptionPrice"
                    type="number"
                    step="0.01"
                    defaultValue={settings?.subscriptionPrice}
                    className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-background text-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground">Billing Cycle</label>
                  <select
                    name="subscriptionCycle"
                    defaultValue={settings?.subscriptionCycle}
                    className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm font-medium focus:outline-none focus:border-primary bg-background text-foreground"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-muted-foreground" />
                    Free Trial Days
                  </label>
                  <input
                    name="trialDays"
                    type="number"
                    defaultValue={settings?.trialDays}
                    className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm focus:outline-none focus:border-primary bg-background text-foreground"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <div className="bg-card border border-border rounded-xl p-6 shadow-xs space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-foreground">Access &amp; Controls</h3>
                <p className="text-xs text-muted-foreground mt-0.5">Manage onboarding and platform availability</p>
              </div>

              <div className="flex items-center justify-between gap-4 p-4 bg-muted/50 rounded-lg border border-border">
                <div>
                  <p className="text-xs font-semibold text-foreground">Self Signup</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5">Let hotels register on their own</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    name="allowSelfOnboarding"
                    type="checkbox"
                    defaultChecked={settings?.allowSelfOnboarding}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-muted-foreground/30 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-card after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
                </label>
              </div>

              <div className="flex items-center justify-between gap-4 p-4 bg-destructive/5 border border-destructive/20 rounded-lg">
                <div>
                  <p className="text-xs font-semibold text-destructive">Maintenance Mode</p>
                  <p className="text-[11px] text-destructive/80 mt-0.5">Stops all guest menus and ordering</p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    name="maintenanceMode"
                    type="checkbox"
                    defaultChecked={settings?.maintenanceMode}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-destructive/30 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-card after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-destructive"></div>
                </label>
              </div>
            </div>

            <div className="p-4 bg-muted/50 border border-border rounded-xl flex items-start gap-3">
              <Info className="w-4 h-4 text-muted-foreground shrink-0 mt-0.5" />
              <p className="text-xs text-muted-foreground leading-relaxed">
                Changes apply to all hotels immediately after saving.
              </p>
            </div>

            <SettingsSubmitButton />
          </div>
        </div>
      </SettingsForm>
    </div>
  );
}
