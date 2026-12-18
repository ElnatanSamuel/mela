"use client";

import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, Download, Share2, Check, CheckCircle2 } from "lucide-react";
import { formatCurrency } from "@/lib/utils";
import { useToastStore } from "@/lib/toast-store";

interface ReceiptItem {
  name: string;
  quantity: number;
  unitPrice: string;
  modifiers: { name: string; priceDelta: number }[];
  status?: string;
}

interface GuestReceiptProps {
  orderId?: string;
  hotelId?: string;
  tableId?: string;
  onBack: () => void;
}

export default function GuestReceipt({ orderId, hotelId, tableId, onBack }: GuestReceiptProps) {
  const [isDownloading, setIsDownloading] = useState(false);
  const [sharedCopied, setSharedCopied] = useState(false);

  const isCombined = Boolean(hotelId && tableId);
  const { data, isLoading, error } = useQuery({
    queryKey: isCombined ? ["guest-table-bill", hotelId, tableId] : ["guest-receipt", orderId],
    queryFn: async () => {
      const url = isCombined
        ? `/api/guest/bill?hotelId=${encodeURIComponent(hotelId!)}&tableId=${encodeURIComponent(tableId!)}`
        : `/api/guest/orders/${orderId}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to load receipt");
      return res.json();
    },
    enabled: Boolean(isCombined || orderId),
  });

  if (isLoading) {
    return (
      <div className="px-4 py-20 text-center">
        <Loader2 className="w-8 h-8 text-stone-300 mx-auto animate-spin" />
        <p className="text-xs text-stone-400 mt-4 uppercase tracking-widest font-bold">Loading receipt...</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="px-4 py-20 text-center">
        <p className="text-sm text-stone-400">Could not load receipt</p>
        <button onClick={onBack} className="mt-4 text-xs font-bold text-stone-900 uppercase tracking-widest">
          Back to Menu
        </button>
      </div>
    );
  }

  const { order, hotel, items, receiptSettings: settings } = data;
  const subtotal = items.reduce((sum: number, item: ReceiptItem) => {
    const itemTotal = parseFloat(item.unitPrice) * item.quantity;
    const modTotal = item.modifiers.reduce((s: number, m: any) => s + m.priceDelta, 0) * item.quantity;
    return sum + itemTotal + modTotal;
  }, 0);

  const vat = settings.showVat ? parseFloat(order.vatAmount || "0") : 0;
  const service = settings.showServiceCharge ? parseFloat(order.serviceCharge || "0") : 0;
  const total = parseFloat(order.totalAmount || "0");
  const discount = parseFloat(order.discountAmount || "0");
  const tip = parseFloat(order.tipAmount || "0");

  const showVat = settings.showVat && vat > 0;
  const showService = settings.showServiceCharge && service > 0;

  const buildBillText = () => {
    const lines: string[] = [
      `${hotel?.name || "Hotel"} — Bill`,
      `Table ${order.tableNumber || order.tableId?.slice(0, 4) || "—"}`,
      new Date(order.createdAt).toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
      "---",
      ...items.map((item: ReceiptItem) => {
        const modSum = item.modifiers.reduce((s, m) => s + m.priceDelta, 0);
        const lineTotal = (parseFloat(item.unitPrice) + modSum) * item.quantity;
        return `${item.quantity}x ${item.name} — ${formatCurrency(lineTotal.toString())}`;
      }),
      "---",
      `Subtotal: ${formatCurrency(subtotal.toString())}`,
    ];
    if (showVat) lines.push(`VAT: ${formatCurrency(vat.toString())}`);
    if (showService) lines.push(`Service Charge: ${formatCurrency(service.toString())}`);
    if (discount > 0) lines.push(`Discount: -${formatCurrency(discount.toString())}`);
    if (tip > 0) lines.push(`Tip: ${formatCurrency(tip.toString())}`);
    lines.push(`TOTAL: ${formatCurrency(total.toString())} ETB`);
    return lines.join("\n");
  };

  const renderReceiptBlob = async (): Promise<Blob | null> => {
    const scale = 2;
    const width = 360;
    const lineHeight = 20;
    const headerLines = 5 + (hotel?.location ? 1 : 0) + (hotel?.phone ? 1 : 0);
    const totalRows =
      2 +
      (showVat ? 1 : 0) +
      (showService ? 1 : 0) +
      (discount > 0 ? 1 : 0) +
      (tip > 0 ? 1 : 0);
    const height = Math.max(
      340,
      110 + (headerLines + items.length + totalRows) * lineHeight,
    );

    const canvas = document.createElement("canvas");
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.scale(scale, scale);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#171717";

    let y = 34;
    ctx.textAlign = "center";
    ctx.font = "bold 16px ui-monospace, monospace";
    ctx.fillText((hotel?.name || "Hotel").toUpperCase(), width / 2, y);
    y += 18;

    ctx.font = "11px ui-monospace, monospace";
    ctx.fillStyle = "#737373";
    if (hotel?.location) {
      ctx.fillText(hotel.location, width / 2, y);
      y += 16;
    }
    if (hotel?.phone) {
      ctx.fillText(hotel.phone, width / 2, y);
      y += 16;
    }

    ctx.fillStyle = "#171717";
    ctx.fillText(
      `Table ${order.tableNumber || order.tableId?.slice(0, 4) || "—"} • ${new Date(
        order.createdAt,
      ).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}`,
      width / 2,
      y,
    );
    y += 16;

    ctx.strokeStyle = "#d4d4d4";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 22;

    ctx.font = "12px ui-monospace, monospace";
    for (const item of items as ReceiptItem[]) {
      const modSum = item.modifiers.reduce((s, m) => s + m.priceDelta, 0);
      const lineTotal = (parseFloat(item.unitPrice) + modSum) * item.quantity;
      ctx.textAlign = "left";
      const label = `${item.quantity}x ${item.name}`;
      ctx.fillText(label.slice(0, 26), 24, y);
      ctx.textAlign = "right";
      ctx.fillText(formatCurrency(lineTotal.toString()), width - 24, y);
      y += lineHeight;
    }

    y += 6;
    ctx.strokeStyle = "#d4d4d4";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 20;

    const drawSummaryRow = (label: string, value: string, bold = false) => {
      ctx.font = bold
        ? "bold 14px ui-monospace, monospace"
        : "12px ui-monospace, monospace";
      ctx.textAlign = "left";
      ctx.fillText(label, 24, y);
      ctx.textAlign = "right";
      ctx.fillText(value, width - 24, y);
      y += bold ? 24 : 18;
    };

    drawSummaryRow("Subtotal", formatCurrency(subtotal.toString()));
    if (showVat) drawSummaryRow("VAT", formatCurrency(vat.toString()));
    if (showService)
      drawSummaryRow("Service Charge", formatCurrency(service.toString()));
    if (discount > 0)
      drawSummaryRow("Discount", `-${formatCurrency(discount.toString())}`);
    if (tip > 0) drawSummaryRow("Tip", formatCurrency(tip.toString()));

    y += 4;
    ctx.strokeStyle = "#171717";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(24, y);
    ctx.lineTo(width - 24, y);
    ctx.stroke();
    y += 22;

    drawSummaryRow("TOTAL", `${formatCurrency(total.toString())} ETB`, true);

    ctx.textAlign = "center";
    ctx.font = "10px ui-monospace, monospace";
    ctx.fillStyle = "#737373";
    ctx.fillText("Powered by Mela", width / 2, y + 12);

    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  };

  const handleDownload = async () => {
    setIsDownloading(true);
    try {
      const blob = await renderReceiptBlob();
      if (!blob) throw new Error("Could not generate receipt");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `bill-table-${order.tableNumber || "order"}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      useToastStore.getState().addToast("Bill downloaded", "success");
    } catch {
      useToastStore.getState().addToast("Could not download bill", "error");
    } finally {
      setIsDownloading(false);
    }
  };

  const handleShare = async () => {
    const text = buildBillText();
    try {
      const blob = await renderReceiptBlob();
      const file = blob
        ? new File([blob], `bill-table-${order.tableNumber || "order"}.png`, {
            type: "image/png",
          })
        : null;

      if (navigator.share) {
        if (file && navigator.canShare?.({ files: [file] })) {
          await navigator.share({
            title: `${hotel?.name || "Hotel"} Bill`,
            text,
            files: [file],
          });
          return;
        }
        await navigator.share({
          title: `${hotel?.name || "Hotel"} Bill`,
          text,
        });
        return;
      }

      await navigator.clipboard.writeText(text);
      setSharedCopied(true);
      useToastStore.getState().addToast("Bill copied to clipboard", "success");
      setTimeout(() => setSharedCopied(false), 2000);
    } catch (err: any) {
      if (err?.name === "AbortError") return;
      try {
        await navigator.clipboard.writeText(text);
        setSharedCopied(true);
        useToastStore.getState().addToast("Bill copied to clipboard", "success");
        setTimeout(() => setSharedCopied(false), 2000);
      } catch {
        useToastStore.getState().addToast("Could not share bill", "error");
      }
    }
  };

  return (
    <div className="px-4 py-6">
      <div className="max-w-sm mx-auto">
        <button
          onClick={onBack}
          className="text-stone-400 mb-6 text-xs font-bold uppercase tracking-widest hover:text-stone-900 transition-colors"
        >
          Back to Menu
        </button>

        <div className="bg-white rounded-[6px] border border-neutral-200 shadow-md overflow-hidden max-w-[320px] mx-auto">
          <div className="p-6 font-mono text-[11px] text-neutral-900 leading-relaxed">
            {/* Logo */}
            {settings.showLogo && hotel?.logoUrl && (
              <div className="flex justify-center mb-3">
                <img src={hotel.logoUrl} alt="Logo" className="h-12 object-contain" />
              </div>
            )}

            {/* Header */}
            <div className="text-center mb-1">
              <p className="text-sm font-black uppercase tracking-wider">{hotel?.name || "Hotel"}</p>
              {hotel?.location && <p className="text-[9px] text-neutral-500 mt-0.5">{hotel.location}</p>}
              {hotel?.phone && <p className="text-[9px] text-neutral-500">{hotel.phone}</p>}
            </div>

            <p className="text-center text-[10px] font-bold text-neutral-700 mt-3 mb-2">{settings.headerText}</p>

            {/* Divider */}
            <div className="border-t border-dashed border-neutral-300 my-3" />

            {/* Order Info */}
            <div className="flex justify-between text-[9px] text-neutral-500 mb-3">
              <span>Table {order.tableNumber || order.tableId?.slice(0, 4) || "—"}</span>
              <span>
                {order.ordersCount > 1
                  ? `${order.ordersCount} Orders`
                  : `#${order.id?.slice(0, 8) || ""}`}
              </span>
            </div>
            <p className="text-[9px] text-neutral-500 mb-3">
              {new Date(order.createdAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}
              {" "}
              {new Date(order.createdAt).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })}
            </p>

            {/* Divider */}
            <div className="border-t border-dashed border-neutral-300 my-3" />

            {/* Column Headers */}
            <div className="flex justify-between text-[9px] text-neutral-500 font-bold mb-2">
              <span>ITEM</span>
              <span className="flex gap-4">
                <span>QTY</span>
                <span className="w-12 text-right">TOTAL</span>
              </span>
            </div>

            {/* Items */}
            {items.map((item: ReceiptItem, i: number) => (
              <div key={i} className="mb-1.5">
                <div className="flex justify-between text-[10px]">
                  <span className="truncate flex-1 mr-2 flex items-center gap-1">
                    {settings.showItemStatus && item.status === "completed" && (
                      <CheckCircle2 className="w-2.5 h-2.5 text-green-500 shrink-0" />
                    )}
                    {item.name}
                  </span>
                  <span className="text-neutral-500 w-6 text-center">{item.quantity}</span>
                  <span className="w-16 text-right tabular-nums">{formatCurrency((parseFloat(item.unitPrice) * item.quantity).toString())}</span>
                </div>
                {item.modifiers?.map((mod: any, j: number) => (
                  <div key={j} className="flex justify-between text-[9px] text-neutral-400 pl-3">
                    <span>+ {mod.name}</span>
                    <span>{mod.priceDelta > 0 ? `+${formatCurrency(mod.priceDelta.toString())}` : ""}</span>
                  </div>
                ))}
              </div>
            ))}

            {/* Divider */}
            <div className="border-t border-dashed border-neutral-300 my-3" />

            {/* Totals */}
            <div className="space-y-1.5 text-[10px]">
              <div className="flex justify-between">
                <span className="text-neutral-500">Subtotal</span>
                <span className="tabular-nums">{formatCurrency(subtotal.toString())}</span>
              </div>
              {showVat && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">VAT 15%</span>
                  <span className="tabular-nums">{formatCurrency(vat.toFixed(2))}</span>
                </div>
              )}
              {showService && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Service 10%</span>
                  <span className="tabular-nums">{formatCurrency(service.toFixed(2))}</span>
                </div>
              )}
              {discount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span className="tabular-nums">-{formatCurrency(discount.toString())}</span>
                </div>
              )}
              {tip > 0 && (
                <div className="flex justify-between">
                  <span className="text-neutral-500">Tip</span>
                  <span className="tabular-nums">{formatCurrency(tip.toString())}</span>
                </div>
              )}
            </div>

            {/* Divider */}
            <div className="border-t-2 border-neutral-900 my-3" />

            {/* Total */}
            <div className="flex justify-between text-sm font-black">
              <span>TOTAL</span>
              <span className="tabular-nums">{formatCurrency(total.toString())} ETB</span>
            </div>

            {/* Divider */}
            <div className="border-t-2 border-neutral-900 my-3" />

            {/* Payment Status */}
            <div className="text-center text-[9px] font-bold mb-1">
              <span className={order.paymentStatus === "paid" ? "text-green-600" : "text-neutral-500"}>
                {order.paymentStatus === "paid" ? "PAID" : order.orderType === "cash" ? "CASH" : "PENDING"}
              </span>
            </div>

            {/* Footer */}
            <p className="text-center text-[9px] text-neutral-500 mt-4">{settings.footerText}</p>
            <p className="text-center text-[8px] text-neutral-400 mt-2">Powered by Mela</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 mt-5">
          <button
            type="button"
            onClick={handleDownload}
            disabled={isDownloading}
            className="bg-white border border-stone-200 text-stone-900 py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-[0.98] transition-transform disabled:opacity-50"
          >
            {isDownloading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Download className="w-4 h-4" />
            )}
            Download
          </button>
          <button
            type="button"
            onClick={handleShare}
            className="bg-white border border-stone-200 text-stone-900 py-3.5 rounded-2xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            {sharedCopied ? (
              <>
                <Check className="w-4 h-4 text-emerald-600" />
                Copied
              </>
            ) : (
              <>
                <Share2 className="w-4 h-4" />
                Share
              </>
            )}
          </button>
        </div>

        <button
          onClick={onBack}
          className="w-full mt-3 bg-stone-900 text-white py-4 rounded-2xl text-xs font-black uppercase tracking-widest active:scale-[0.98] transition-transform"
        >
          Done
        </button>
      </div>
    </div>
  );
}
