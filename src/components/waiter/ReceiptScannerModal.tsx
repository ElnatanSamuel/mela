"use client";

import React, { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { useToastStore } from "@/lib/toast-store";
import { extractAmountFromOcrText } from "@/lib/ocr-amount";
import {
  X,
  Camera,
  Upload,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ExternalLink,
} from "lucide-react";

interface ReceiptScannerOrder {
  id: string;
  tableNumber?: string;
  total_amount: string;
  payment_proof_url?: string | null;
  ocr_amount?: string | null;
  ocr_status?: "matched" | "mismatch" | "unreadable" | null;
}

interface ReceiptScannerModalProps {
  order: ReceiptScannerOrder;
  onClose: () => void;
  onSaved: (result: {
    payment_proof_url: string;
    ocr_amount: string | null;
    ocr_status: "matched" | "mismatch" | "unreadable";
    payment_status: string;
  }) => void;
}

async function normalizeImageToJpeg(file: File): Promise<File> {
  if (file.type === "image/jpeg" && file.size <= 3 * 1024 * 1024) {
    return file;
  }

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxDim = 1600;
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const scale = maxDim / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          resolve(new File([blob], "receipt.jpg", { type: "image/jpeg" }));
        },
        "image/jpeg",
        0.85
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

export function ReceiptScannerModal({
  order,
  onClose,
  onSaved,
}: ReceiptScannerModalProps) {
  const addToast = useToastStore((s) => s.addToast);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const expectedAmount = parseFloat(order.total_amount || "0");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(
    order.payment_proof_url || null
  );
  const blobUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);
  const [ocrProgress, setOcrProgress] = useState<number>(0);
  const [isScanning, setIsScanning] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [detectedAmount, setDetectedAmount] = useState<number | null>(
    order.ocr_amount ? parseFloat(order.ocr_amount) : null
  );
  const [ocrScanned, setOcrScanned] = useState(false);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawFile = e.target.files?.[0];
    e.target.value = "";
    if (!rawFile) return;

    setIsScanning(true);
    setOcrProgress(0);
    setOcrScanned(false);
    setDetectedAmount(null);

    try {
      const normalized = await normalizeImageToJpeg(rawFile);
      setSelectedFile(normalized);
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      const objectUrl = URL.createObjectURL(normalized);
      blobUrlRef.current = objectUrl;
      setPreviewUrl(objectUrl);

      const Tesseract = (await import("tesseract.js")).default;
      const result = await Tesseract.recognize(normalized, "eng", {
        logger: (m) => {
          if (m.status === "recognizing text" && typeof m.progress === "number") {
            setOcrProgress(Math.round(m.progress * 100));
          }
        },
      });

      const amount = extractAmountFromOcrText(result.data.text || "", expectedAmount);
      setDetectedAmount(amount);
      setOcrScanned(true);
    } catch (err) {
      console.error("OCR scan error:", err);
      addToast("Could not read receipt text, you can still save the photo", "info");
      setOcrScanned(true);
    } finally {
      setIsScanning(false);
    }
  };

  const handleSave = async () => {
    if (!selectedFile) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (detectedAmount !== null && Number.isFinite(detectedAmount)) {
        formData.append("ocrAmount", detectedAmount.toFixed(2));
      }

      const res = await fetch(`/api/orders/${order.id}/payment-proof`, {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      addToast(
        data.ocrStatus === "matched"
          ? "Receipt matched & order marked paid"
          : data.ocrStatus === "mismatch"
          ? "Receipt saved (amount mismatch)"
          : "Receipt saved",
        data.ocrStatus === "matched" ? "success" : "info"
      );

      onSaved({
        payment_proof_url: data.paymentProofUrl,
        ocr_amount: data.ocrAmount,
        ocr_status: data.ocrStatus,
        payment_status: data.paymentStatus,
      });
      onClose();
    } catch (err: any) {
      addToast(err.message || "Failed to save receipt", "error");
    } finally {
      setIsUploading(false);
    }
  };

  const matchStatus: "matched" | "mismatch" | "unreadable" | null = ocrScanned
    ? detectedAmount !== null && Number.isFinite(detectedAmount)
      ? Math.abs(detectedAmount - expectedAmount) <= 1
        ? "matched"
        : "mismatch"
      : "unreadable"
    : order.ocr_status || null;

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full max-w-md bg-background border border-border rounded-t-2xl sm:rounded-2xl overflow-hidden flex flex-col max-h-[92dvh]">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 py-3 border-b border-border bg-card">
          <div>
            <h2 className="text-sm font-black uppercase tracking-tight text-foreground">
              Scan Payment Receipt
            </h2>
            <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
              Table #{order.tableNumber || "?"} · Telebirr / CBE
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Expected Amount */}
          <div className="bg-card border border-border rounded-xl p-3.5 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Order Total
            </span>
            <span className="text-lg font-black font-mono text-foreground">
              {expectedAmount.toFixed(2)} ETB
            </span>
          </div>

          {/* Hidden File Inputs */}
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFilePicked}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*"
            onChange={handleFilePicked}
            className="hidden"
          />

          {/* Capture / Upload buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => cameraInputRef.current?.click()}
              disabled={isScanning || isUploading}
              className="py-3.5 px-3 rounded-xl bg-primary text-primary-foreground text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-all hover:opacity-90"
            >
              <Camera className="w-4 h-4" />
              Take Photo
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              disabled={isScanning || isUploading}
              className="py-3.5 px-3 rounded-xl bg-card border border-border text-foreground text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-transform"
            >
              <Upload className="w-4 h-4" />
              Upload Image
            </button>
          </div>

          {/* Preview */}
          {previewUrl && (
            <div className="relative rounded-xl overflow-hidden border border-border bg-muted/30">
              <img
                src={previewUrl}
                alt="Payment receipt"
                className="w-full max-h-64 object-contain bg-black/5"
              />
              {order.payment_proof_url && !selectedFile && (
                <a
                  href={order.payment_proof_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="absolute bottom-2 right-2 bg-black/70 text-white text-[10px] font-bold px-2.5 py-1 rounded-md flex items-center gap-1"
                >
                  Open <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          )}

          {/* Scanning Progress */}
          {isScanning && (
            <div className="bg-card border border-border rounded-xl p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="flex items-center gap-2 text-foreground">
                  <Loader2 className="w-4 h-4 animate-spin text-primary" />
                  Checking receipt amount...
                </span>
                <span className="font-mono text-muted-foreground">{ocrProgress}%</span>
              </div>
              <div className="w-full h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-200"
                  style={{ width: `${ocrProgress}%` }}
                />
              </div>
            </div>
          )}

          {/* OCR Result */}
          {!isScanning && matchStatus && (
            <div
              className={cn(
                "rounded-xl border p-3.5 space-y-1.5",
                matchStatus === "matched" && "bg-green-500/10 border-green-500/30",
                matchStatus === "mismatch" && "bg-red-500/10 border-red-500/30",
                matchStatus === "unreadable" && "bg-amber-500/10 border-amber-500/30"
              )}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {matchStatus === "matched" && (
                    <CheckCircle2 className="w-4 h-4 text-green-600" />
                  )}
                  {matchStatus === "mismatch" && (
                    <AlertTriangle className="w-4 h-4 text-red-600" />
                  )}
                  {matchStatus === "unreadable" && (
                    <HelpCircle className="w-4 h-4 text-amber-600" />
                  )}
                  <span
                    className={cn(
                      "text-xs font-black uppercase tracking-wider",
                      matchStatus === "matched" && "text-green-600",
                      matchStatus === "mismatch" && "text-red-600",
                      matchStatus === "unreadable" && "text-amber-600"
                    )}
                  >
                    {matchStatus === "matched"
                      ? "Amount Matched"
                      : matchStatus === "mismatch"
                      ? "Amount Mismatch"
                      : "Amount Not Detected"}
                  </span>
                </div>
                {detectedAmount !== null && (
                  <span className="text-sm font-black font-mono text-foreground">
                    {detectedAmount.toFixed(2)} ETB
                  </span>
                )}
              </div>
              {matchStatus === "mismatch" && detectedAmount !== null && (
                <p className="text-[11px] font-bold text-red-600">
                  Receipt shows {detectedAmount.toFixed(2)} ETB vs order total{" "}
                  {expectedAmount.toFixed(2)} ETB (diff{" "}
                  {(detectedAmount - expectedAmount).toFixed(2)} ETB).
                </p>
              )}
              {matchStatus === "unreadable" && (
                <p className="text-[11px] font-bold text-amber-700 dark:text-amber-400">
                  OCR could not read the ETB amount. You can retake a clearer photo or save it anyway.
                </p>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 p-4 border-t border-border bg-card flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-3 rounded-xl border border-border text-xs font-black uppercase tracking-wider text-muted-foreground"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={!selectedFile || isScanning || isUploading}
            className="flex-1 bg-primary text-primary-foreground py-3 rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.98] transition-all hover:opacity-90"
          >
            {isUploading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              "Save Receipt to Order"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
