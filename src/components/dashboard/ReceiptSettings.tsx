"use client";

import React, { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { Save, Loader2, Receipt, Check } from "lucide-react";

interface ReceiptSettingsResponse {
  headerText: string;
  footerText: string;
  showLogo: boolean;
  showVat: boolean;
  showServiceCharge: boolean;
  showItemStatus: boolean;
  hotel: {
    name: string;
    logoUrl: string | null;
    location: string | null;
    phone: string | null;
  } | null;
}

interface ReceiptSettingsData {
  headerText: string;
  footerText: string;
  showLogo: boolean;
  showVat: boolean;
  showServiceCharge: boolean;
  showItemStatus: boolean;
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      onClick={() => onChange(!value)}
      className="flex items-center justify-between w-full px-3.5 py-2.5 bg-muted/50 border border-border rounded-lg hover:border-muted-foreground/30 transition-colors"
    >
      <span className="text-xs font-medium text-foreground">{label}</span>
      <div
        className={`relative w-9 h-5 rounded-full shrink-0 transition-colors ${
          value ? "bg-primary" : "bg-muted-foreground/30"
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4 h-4 rounded-full bg-white transition-transform ${
            value ? "translate-x-4" : "translate-x-0"
          }`}
        />
      </div>
    </button>
  );
}

export default function ReceiptSettings() {
  const queryClient = useQueryClient();
  const [settings, setSettings] = useState<ReceiptSettingsData>({
    headerText: "Thank you!",
    footerText: "Visit again!",
    showLogo: true,
    showVat: true,
    showServiceCharge: true,
    showItemStatus: false,
  });
  const [saved, setSaved] = useState(false);

  const { data, isLoading } = useQuery<ReceiptSettingsResponse>({
    queryKey: ["receipt-settings"],
    queryFn: () => fetchJson("/api/receipt-settings"),
  });

  const hotel = data?.hotel;

  useEffect(() => {
    if (data) {
      setSettings({
        headerText: data.headerText,
        footerText: data.footerText,
        showLogo: data.showLogo,
        showVat: data.showVat,
        showServiceCharge: data.showServiceCharge,
        showItemStatus: data.showItemStatus,
      });
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/receipt-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      if (!res.ok) throw new Error("Failed to save");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["receipt-settings"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
  });

  const previewItems = [
    { name: "Pasta Carbonara", qty: 1, price: 350 },
    { name: "Espresso", qty: 2, price: 120 },
    { name: "Caesar Salad", qty: 1, price: 280 },
  ];
  const subtotal = previewItems.reduce((sum, i) => sum + i.qty * i.price, 0);
  const vat = settings.showVat ? Math.round(subtotal * 0.15) : 0;
  const service = settings.showServiceCharge ? Math.round(subtotal * 0.10) : 0;
  const total = subtotal + vat + service;

  return (
    <div className="bg-card border border-border rounded-xl p-6 space-y-5">
      <div className="flex items-center gap-2.5 pb-3 border-b border-border">
        <div className="p-2 bg-muted rounded-lg">
          <Receipt className="w-4 h-4 text-foreground" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">Receipt Customization</h3>
          <p className="text-xs text-muted-foreground">Customize printed and digital receipts</p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="w-5 h-5 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* Settings */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Header Text</label>
              <input
                value={settings.headerText}
                onChange={(e) => setSettings({ ...settings, headerText: e.target.value })}
                className="w-full h-10 px-3.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-primary text-foreground transition-colors"
                placeholder="Thank you!"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Footer Text</label>
              <input
                value={settings.footerText}
                onChange={(e) => setSettings({ ...settings, footerText: e.target.value })}
                className="w-full h-10 px-3.5 bg-background border border-border rounded-lg text-sm focus:outline-none focus:border-primary text-foreground transition-colors"
                placeholder="Visit again!"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1.5">Display Options</label>
              <div className="space-y-2">
                <Toggle label="Show Logo" value={settings.showLogo} onChange={(v) => setSettings({ ...settings, showLogo: v })} />
                <Toggle label="Show VAT" value={settings.showVat} onChange={(v) => setSettings({ ...settings, showVat: v })} />
                <Toggle label="Show Service Charge" value={settings.showServiceCharge} onChange={(v) => setSettings({ ...settings, showServiceCharge: v })} />
                <Toggle label="Show Item Status" value={settings.showItemStatus} onChange={(v) => setSettings({ ...settings, showItemStatus: v })} />
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {saveMutation.isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : saved ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                {saved ? "Saved" : "Save Receipt Settings"}
              </button>
            </div>
          </div>

          {/* Receipt Preview */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground">Live Preview</p>
            <div className="bg-white rounded-xl border border-neutral-200 overflow-hidden max-w-[320px] mx-auto">
              {/* Receipt Paper */}
              <div className="p-6 font-mono text-[11px] text-neutral-900 leading-relaxed">
                {/* Logo */}
                {settings.showLogo && hotel?.logoUrl && (
                  <div className="flex justify-center mb-3">
                    <img src={hotel.logoUrl} alt="Logo" className="h-12 object-contain" />
                  </div>
                )}

                {/* Header */}
                <div className="text-center mb-1">
                  <p className="text-sm font-black uppercase tracking-wider">{hotel?.name || "Hotel Name"}</p>
                  {hotel?.location && <p className="text-[9px] text-neutral-500 mt-0.5">{hotel.location}</p>}
                  {hotel?.phone && <p className="text-[9px] text-neutral-500">{hotel.phone}</p>}
                </div>

                <p className="text-center text-[10px] font-bold text-neutral-700 mt-3 mb-2">{settings.headerText}</p>

                {/* Divider */}
                <div className="border-t border-dashed border-neutral-300 my-3" />

                {/* Order Info */}
                <div className="flex justify-between text-[9px] text-neutral-500 mb-3">
                  <span>Table 5</span>
                  <span>#1024</span>
                </div>
                <p className="text-[9px] text-neutral-500 mb-3">{new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })} {new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}</p>

                {/* Divider */}
                <div className="border-t border-dashed border-neutral-300 my-3" />

                {/* Column Headers */}
                <div className="flex justify-between text-[9px] text-neutral-500 font-bold mb-2">
                  <span>ITEM</span>
                  <span>QTY</span>
                  <span>TOTAL</span>
                </div>

                {/* Items */}
                {previewItems.map((item, i) => (
                  <div key={i} className="flex justify-between text-[10px] mb-1.5">
                    <span className="truncate flex-1 mr-2">{item.name}</span>
                    <span className="text-neutral-500 w-6 text-center">{item.qty}</span>
                    <span className="w-12 text-right">{item.price}</span>
                  </div>
                ))}

                {/* Divider */}
                <div className="border-t border-dashed border-neutral-300 my-3" />

                {/* Totals */}
                <div className="space-y-1.5 text-[10px]">
                  <div className="flex justify-between">
                    <span className="text-neutral-500">Subtotal</span>
                    <span>{subtotal}</span>
                  </div>
                  {settings.showVat && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">VAT 15%</span>
                      <span>{vat}</span>
                    </div>
                  )}
                  {settings.showServiceCharge && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Service 10%</span>
                      <span>{service}</span>
                    </div>
                  )}
                </div>

                {/* Divider */}
                <div className="border-t-2 border-neutral-900 my-3" />

                {/* Total */}
                <div className="flex justify-between text-sm font-black">
                  <span>TOTAL</span>
                  <span>{total}</span>
                </div>

                {/* Divider */}
                <div className="border-t-2 border-neutral-900 my-3" />

                {/* Footer */}
                <p className="text-center text-[9px] text-neutral-500 mt-4">{settings.footerText}</p>
                <p className="text-center text-[8px] text-neutral-400 mt-2">Powered by Mela</p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
