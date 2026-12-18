"use client";

import React, { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Landmark, Plus, Trash2, Save, Loader2, Check, Copy } from "lucide-react";
import {
  ETHIOPIAN_PAYMENT_PROVIDERS,
  type PaymentAccount,
} from "@/lib/payment-accounts";

interface PaymentAccountsManagerProps {
  initialAccounts: PaymentAccount[];
}

export default function PaymentAccountsManager({
  initialAccounts,
}: PaymentAccountsManagerProps) {
  const queryClient = useQueryClient();
  const [accounts, setAccounts] = useState<PaymentAccount[]>(initialAccounts);
  const [provider, setProvider] = useState("Telebirr");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async (nextAccounts: PaymentAccount[]) => {
      setErrorMsg(null);
      const res = await fetch("/api/hotel-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentAccounts: nextAccounts }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Failed to save payment accounts");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hotel-settings"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    },
    onError: (err: Error) => {
      setErrorMsg(err.message || "Failed to save payment accounts");
    },
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedProvider = provider.trim();
    const trimmedName = accountName.trim();
    const trimmedNumber = accountNumber.trim();
    if (!trimmedProvider || !trimmedName || !trimmedNumber) {
      setErrorMsg("Fill in provider, account name, and account number.");
      return;
    }

    const nextAccounts: PaymentAccount[] = [
      ...accounts,
      {
        id: crypto.randomUUID(),
        provider: trimmedProvider,
        accountName: trimmedName,
        accountNumber: trimmedNumber,
      },
    ];
    setAccounts(nextAccounts);
    setAccountName("");
    setAccountNumber("");
    setErrorMsg(null);
    saveMutation.mutate(nextAccounts);
  };

  const handleRemove = (id: string) => {
    const nextAccounts = accounts.filter((a) => a.id !== id);
    setAccounts(nextAccounts);
    saveMutation.mutate(nextAccounts);
  };

  const handleCopy = async (acc: PaymentAccount) => {
    try {
      await navigator.clipboard.writeText(acc.accountNumber);
      setCopiedId(acc.id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Add Account Form */}
      <form
        onSubmit={handleAdd}
        className="lg:col-span-6 bg-card border border-border rounded-xl p-6 space-y-5"
      >
        <div className="flex items-center gap-2.5 pb-3 border-b border-border">
          <div className="p-2 bg-muted rounded-lg">
            <Landmark className="w-4 h-4 text-foreground" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Add Payment Account
            </h3>
            <p className="text-xs text-muted-foreground">
              Add Ethiopian bank or mobile money accounts shown to guests on the menu
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-semibold text-foreground block">
            Quick Select Provider
          </label>
          <div className="flex flex-wrap gap-1.5">
            {ETHIOPIAN_PAYMENT_PROVIDERS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setProvider(p)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
                  provider === p
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-muted/50 text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Bank / Provider Name
          </label>
          <input
            type="text"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            placeholder="e.g. Telebirr, CBE, Dashen Bank"
            className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm font-medium focus:outline-none focus:border-primary bg-background text-foreground"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Account Holder Name
          </label>
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="e.g. Tona Hotel PLC"
            className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm font-medium focus:outline-none focus:border-primary bg-background text-foreground"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">
            Account / Phone Number
          </label>
          <input
            type="text"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder="e.g. 1000123456789 or 0911223344"
            className="w-full px-3.5 py-2.5 border border-border rounded-lg text-sm font-mono font-medium focus:outline-none focus:border-primary bg-background text-foreground"
          />
        </div>

        {errorMsg && (
          <p className="text-xs font-medium text-destructive">{errorMsg}</p>
        )}

        <div className="flex items-center justify-between pt-2">
          {saved ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <Check className="w-3.5 h-3.5" />
              Saved
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground rounded-lg text-xs font-bold uppercase tracking-widest hover:opacity-90 disabled:opacity-50"
          >
            {saveMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            Add Account
          </button>
        </div>
      </form>

      {/* Saved Accounts List */}
      <div className="lg:col-span-6 bg-card border border-border rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-border">
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Saved Payment Accounts
            </h3>
            <p className="text-xs text-muted-foreground">
              Guests can view and copy these when paying
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-muted-foreground">
            {accounts.length} {accounts.length === 1 ? "account" : "accounts"}
          </span>
        </div>

        {accounts.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Landmark className="w-8 h-8 text-muted-foreground/30 mx-auto" />
            <p className="text-xs font-medium text-muted-foreground">
              No payment accounts added yet. Add Telebirr, CBE, or Dashen Bank on the left.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {accounts.map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between gap-3 p-3.5 bg-muted/40 border border-border rounded-lg"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-foreground">
                    {acc.provider}
                  </p>
                  <p className="text-xs text-muted-foreground truncate">
                    {acc.accountName}
                  </p>
                  <p className="text-sm font-mono font-bold text-foreground mt-0.5 tabular-nums">
                    {acc.accountNumber}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleCopy(acc)}
                    title="Copy account number"
                    className="p-2 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {copiedId === acc.id ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(acc.id)}
                    disabled={saveMutation.isPending}
                    title="Remove account"
                    className="p-2 rounded-lg border border-border bg-background hover:bg-destructive/10 text-muted-foreground hover:text-destructive transition-colors disabled:opacity-50"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
