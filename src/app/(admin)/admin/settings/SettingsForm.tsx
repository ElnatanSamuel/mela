"use client";

import React from "react";
import { useFormStatus } from "react-dom";
import { Loader2, Save } from "lucide-react";
import { useToastStore } from "@/lib/toast-store";

interface SettingsFormProps {
  action: (formData: FormData) => Promise<void>;
  children: React.ReactNode;
}

export function SettingsForm({ action, children }: SettingsFormProps) {
  const addToast = useToastStore((s) => s.addToast);

  const handleAction = async (formData: FormData) => {
    try {
      await action(formData);
      addToast("Settings saved", "success");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to save settings";
      addToast(message, "error");
    }
  };

  return (
    <form action={handleAction} className="space-y-8">
      {children}
    </form>
  );
}

export function SettingsSubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="px-8 py-3.5 bg-primary text-primary-foreground rounded-xl text-xs font-bold uppercase tracking-widest hover:opacity-90 disabled:opacity-60 transition-all flex items-center gap-2.5 shadow-sm cursor-pointer disabled:cursor-not-allowed"
    >
      {pending ? (
        <>
          <Loader2 className="w-4 h-4 animate-spin" />
          Saving...
        </>
      ) : (
        <>
          <Save className="w-4 h-4" />
          Save Settings
        </>
      )}
    </button>
  );
}
