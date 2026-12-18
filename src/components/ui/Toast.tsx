"use client";

import React from "react";
import { X, CheckCircle, AlertCircle, Info } from "lucide-react";
import { useToastStore } from "@/lib/toast-store";
import { cn } from "@/lib/utils";
import { motion, AnimatePresence } from "framer-motion";

const icons = {
  success: CheckCircle,
  error: AlertCircle,
  info: Info,
};

const styles = {
  success: "bg-card text-card-foreground border-border border-l-4 border-l-emerald-500",
  error: "bg-card text-card-foreground border-border border-l-4 border-l-destructive",
  info: "bg-card text-card-foreground border-border border-l-4 border-l-blue-500",
};

const iconColors = {
  success: "text-emerald-600 dark:text-emerald-400",
  error: "text-destructive",
  info: "text-blue-600 dark:text-blue-400",
};

export function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  return (
    <div className="fixed bottom-6 right-6 z-[100] flex flex-col gap-3 max-w-sm">
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => {
          const Icon = icons[toast.type];
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 20, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -10, scale: 0.95 }}
              className={cn(
                "flex items-start gap-3 p-4 rounded-xl border shadow-lg",
                styles[toast.type],
              )}
            >
              <Icon className={cn("w-5 h-5 shrink-0 mt-0.5", iconColors[toast.type])} />
              <p className="text-xs font-bold flex-1">{toast.message}</p>
              <button
                onClick={() => removeToast(toast.id)}
                className="shrink-0 opacity-50 hover:opacity-100 transition-opacity"
              >
                <X className="w-4 h-4" />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
