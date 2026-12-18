"use client";

import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Landmark, Plus, Trash2, Loader2, Check, Copy } from "lucide-react";
import {
  SUBSCRIPTION_PAYMENT_PROVIDERS,
  type PaymentAccount,
} from "@/lib/payment-accounts";

interface Props {
  initialAccounts: PaymentAccount[];
}

export default function AdminPaymentAccountsManager({ initialAccounts }: Props) {
  const [accounts, setAccounts] = useState<PaymentAccount[]>(initialAccounts);
  const [provider, setProvider] = useState<string>("CBE");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const saveMutation = useMutation({
    mutationFn: async (nextAccounts: PaymentAccount[]) => {
      setErrorMsg(null);
      const res = await fetch("/api/admin/payment-accounts", {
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
    onSuccess: (data) => {
      if (Array.isArray(data.paymentAccounts)) {
        setAccounts(data.paymentAccounts);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
    onError: (err: Error) => {
      setErrorMsg(err.message || "Failed to save");
    },
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const name = accountName.trim();
    const number = accountNumber.trim();
    if (!name || !number) {
      setErrorMsg("Enter account name and account number.");
      return;
    }
    const next = [
      ...accounts,
      { id: crypto.randomUUID(), provider, accountName: name, accountNumber: number },
    ];
    setAccounts(next);
    setAccountName("");
    setAccountNumber("");
    saveMutation.mutate(next);
  };

  const handleRemove = (id: string) => {
    const next = accounts.filter((a) => a.id !== id);
    setAccounts(next);
    saveMutation.mutate(next);
  };

  return (
    <div className="bg-card border border-border rounded-xl p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-muted rounded-lg">
            <Landmark className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-foreground">
              Subscription Accounts
            </h3>
            <p className="text-xs text-muted-foreground">
              CBE and Telebirr accounts hotels pay into
            </p>
          </div>
        </div>
        {saved && (
          <span className="text-xs font-medium text-green-600 flex items-center gap-1">
            <Check className="w-3.5 h-3.5" />
            Saved
          </span>
        )}
      </div>

      {accounts.length > 0 ? (
        <div className="space-y-2">
          {accounts.map((acc) => (
            <div
              key={acc.id}
              className="flex items-center justify-between gap-2 p-3 rounded-lg bg-muted/40 border border-border"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary">
                    {acc.provider}
                  </span>
                  <span className="text-xs font-semibold text-foreground truncate">
                    {acc.accountName}
                  </span>
                </div>
                <p className="text-xs font-mono text-muted-foreground mt-1">
                  {acc.accountNumber}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(acc.accountNumber);
                    setCopiedId(acc.id);
                    setTimeout(() => setCopiedId(null), 1500);
                  }}
                  className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
                  title="Copy account number"
                >
                  {copiedId === acc.id ? (
                    <Check className="w-3.5 h-3.5 text-green-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleRemove(acc.id)}
                  disabled={saveMutation.isPending}
                  className="p-1.5 rounded-md hover:bg-destructive/10 text-muted-foreground hover:text-destructive"
                  title="Remove account"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground py-2">
          No CBE or Telebirr accounts added yet.
        </p>
      )}

      <form onSubmit={handleAdd} className="space-y-2.5 pt-2 border-t border-border">
        <div className="grid grid-cols-2 gap-2">
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-xs font-medium text-foreground focus:outline-none focus:border-primary"
          >
            {SUBSCRIPTION_PAYMENT_PROVIDERS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            placeholder="Account name"
            className="w-full px-3 py-2 bg-background border border-border rounded-lg text-xs text-foreground focus:outline-none focus:border-primary"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder={provider === "Telebirr" ? "0911223344" : "1000123456789"}
            className="flex-1 px-3 py-2 bg-background border border-border rounded-lg text-xs font-mono text-foreground focus:outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={saveMutation.isPending}
            className="px-3.5 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:opacity-90 flex items-center gap-1.5 shrink-0"
          >
            {saveMutation.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            Add
          </button>
        </div>
        {errorMsg && <p className="text-xs text-destructive">{errorMsg}</p>}
      </form>
    </div>
  );
}
