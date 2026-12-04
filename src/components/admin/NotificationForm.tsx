"use client";

import React, { useState, useRef } from "react";
import { Send, Loader2 } from "lucide-react";
import { sendBroadcast } from "@/lib/actions";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useToastStore } from "@/lib/toast-store";

export function NotificationForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [pendingTitle, setPendingTitle] = useState("");
  const { addToast } = useToastStore();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    setPendingTitle((formData.get("title") as string) || "this announcement");
    setConfirmOpen(true);
  };

  const handleConfirm = async () => {
    if (!formRef.current) return;
    setSending(true);
    try {
      await sendBroadcast(new FormData(formRef.current));
      formRef.current.reset();
      setConfirmOpen(false);
      addToast("Announcement sent to all hotels", "success");
    } catch (err: any) {
      addToast(err?.message || "Failed to send announcement", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Title
          </label>
          <input
            name="title"
            required
            placeholder="e.g. Scheduled System Maintenance"
            className="w-full px-3 py-2 border border-border rounded-md text-sm bg-background text-foreground focus:outline-none focus:border-foreground"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground">
            Message
          </label>
          <textarea
            name="message"
            required
            rows={4}
            placeholder="Tell the hotels what's happening..."
            className="w-full px-3 py-2 border border-border rounded-md text-sm bg-background text-foreground focus:outline-none focus:border-foreground resize-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Type
            </label>
            <select
              name="type"
              className="w-full px-3 py-2 border border-border rounded-md text-sm bg-background text-foreground focus:outline-none focus:border-foreground cursor-pointer"
            >
              <option value="info">Information</option>
              <option value="alert">Critical Alert</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">
              Expires (optional)
            </label>
            <input
              name="expiresAt"
              type="datetime-local"
              className="w-full px-3 py-2 border border-border rounded-md text-sm bg-background text-foreground focus:outline-none focus:border-foreground"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={sending}
          className="w-full py-2.5 px-4 bg-primary text-primary-foreground rounded-lg text-xs font-medium hover:opacity-90 transition-opacity flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          Send Announcement
        </button>
      </form>

      <ConfirmModal
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Send Announcement"
        message={`Broadcast "${pendingTitle}" to all hotel dashboards?`}
        confirmLabel="Send to All"
        isLoading={sending}
      />
    </>
  );
}
