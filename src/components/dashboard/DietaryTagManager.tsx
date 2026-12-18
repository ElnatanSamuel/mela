"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import {
  Plus,
  Loader2,
  AlertTriangle,
  Edit2,
  Trash2,
  X,
} from "lucide-react";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useToastStore } from "@/lib/toast-store";

interface DietaryTag {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  isAllergen: boolean;
  sortOrder: number;
}

const COLOR_OPTIONS = [
  { value: "gray", label: "Gray", class: "bg-muted text-muted-foreground border-border" },
  { value: "green", label: "Green", class: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20" },
  { value: "red", label: "Red", class: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20" },
  { value: "amber", label: "Amber", class: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20" },
  { value: "blue", label: "Blue", class: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20" },
  { value: "slate", label: "Slate", class: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20" },
];

const ICON_OPTIONS = ["🌱", "🥜", "🌶️", "🌾", "🥩", "🧈", "🐟", "⚠️", "🍃", "🔥"];

const EMPTY_TAG_FORM = {
  name: "",
  icon: "🌱",
  color: "gray",
  isAllergen: false,
};

export default function DietaryTagManager({ embedded = false }: { embedded?: boolean }) {
  const queryClient = useQueryClient();
  const { addToast } = useToastStore();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<DietaryTag | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DietaryTag | null>(null);
  const [formData, setFormData] = useState(EMPTY_TAG_FORM);

  const { data: tags = [], isLoading } = useQuery<DietaryTag[]>({
    queryKey: ["dietary-tags"],
    queryFn: async () => {
      const res = await fetch("/api/dietary-tags");
      if (!res.ok) throw new Error("Failed to fetch tags");
      return res.json();
    },
  });

  const upsertMutation = useMutation({
    mutationFn: async (data: typeof EMPTY_TAG_FORM) => {
      const url = editingTag ? `/api/dietary-tags/${editingTag.id}` : "/api/dietary-tags";
      const method = editingTag ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || "Failed to save tag");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dietary-tags"] });
      addToast(editingTag ? "Tag updated" : "Tag created", "success");
      closeForm();
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/dietary-tags/${id}`, { method: "DELETE" });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || "Failed to delete tag");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dietary-tags"] });
      setDeleteTarget(null);
      addToast("Tag deleted", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const openForm = (tag?: DietaryTag) => {
    if (tag) {
      setEditingTag(tag);
      setFormData({
        name: tag.name,
        icon: tag.icon || "🌱",
        color: tag.color || "gray",
        isAllergen: tag.isAllergen,
      });
    } else {
      setEditingTag(null);
      setFormData(EMPTY_TAG_FORM);
    }
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingTag(null);
    setFormData(EMPTY_TAG_FORM);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-14">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        {!embedded ? (
          <div>
            <h2 className="text-xl font-bold text-foreground tracking-tight">
              Dietary & Allergy Tags
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Manage tags for menu items
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {tags.length} {tags.length === 1 ? "tag" : "tags"} configured
          </p>
        )}

        {!isFormOpen && (
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground px-3.5 py-2 rounded-lg text-xs font-semibold hover:bg-primary/90 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Tag
          </button>
        )}
      </div>

      {/* Inline Create / Edit Form */}
      {isFormOpen && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            upsertMutation.mutate(formData);
          }}
          className="bg-muted/40 border border-border rounded-xl p-4 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-foreground">
              {editingTag ? `Edit "${editingTag.name}"` : "New Dietary Tag"}
            </h4>
            <button
              type="button"
              onClick={closeForm}
              className="p-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-foreground mb-1.5 block">
                Tag Name <span className="text-destructive">*</span>
              </label>
              <input
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Gluten-Free, Contains Nuts"
                className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary text-foreground"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, isAllergen: !formData.isAllergen })}
                className={cn(
                  "w-full px-3 py-2 rounded-lg border text-xs font-semibold flex items-center justify-between transition-colors",
                  formData.isAllergen
                    ? "bg-red-500/10 border-red-500/30 text-red-700 dark:text-red-400"
                    : "bg-background border-border text-muted-foreground hover:text-foreground"
                )}
              >
                <span className="flex items-center gap-2">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Allergen Warning
                </span>
                <span className="text-[11px] font-bold">
                  {formData.isAllergen ? "Yes" : "No"}
                </span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground block">Icon</label>
            <div className="flex flex-wrap gap-1.5">
              {ICON_OPTIONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setFormData({ ...formData, icon })}
                  className={cn(
                    "w-9 h-9 rounded-lg border flex items-center justify-center text-base transition-all",
                    formData.icon === icon
                      ? "border-primary bg-primary/10 ring-1 ring-primary"
                      : "bg-background border-border hover:border-muted-foreground/40"
                  )}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground block">Color</label>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, color: opt.value })}
                  className={cn(
                    "px-2.5 py-1 rounded-md text-xs font-semibold border transition-all",
                    opt.class,
                    formData.color === opt.value && "ring-2 ring-foreground ring-offset-1 ring-offset-background"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={closeForm}
              disabled={upsertMutation.isPending}
              className="px-3.5 py-2 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={upsertMutation.isPending || !formData.name.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {upsertMutation.isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {editingTag ? "Save Tag" : "Create Tag"}
            </button>
          </div>
        </form>
      )}

      {/* Tags List */}
      {tags.length === 0 ? (
        <div className="text-center py-12 bg-muted/30 border border-dashed border-border rounded-xl">
          <AlertTriangle className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-xs font-semibold text-foreground">No dietary tags yet</p>
          <p className="text-xs text-muted-foreground mt-1">
            Add tags to label dishes with dietary or allergen info.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
          {tags.map((tag) => {
            const colorOpt = COLOR_OPTIONS.find((c) => c.value === tag.color) || COLOR_OPTIONS[0];
            return (
              <div
                key={tag.id}
                className={cn(
                  "bg-card border rounded-xl p-3 flex items-center justify-between gap-3 hover:border-muted-foreground/40 transition-colors",
                  tag.isAllergen ? "border-red-500/30" : "border-border"
                )}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center text-lg shrink-0">
                    {tag.icon || "🏷️"}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground truncate">{tag.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span
                        className={cn(
                          "px-1.5 py-0.5 rounded text-[10px] font-semibold border capitalize",
                          colorOpt.class
                        )}
                      >
                        {tag.color || "gray"}
                      </span>
                      {tag.isAllergen && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20">
                          Allergen
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => openForm(tag)}
                    title="Edit tag"
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(tag)}
                    title="Delete tag"
                    className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title="Delete Dietary Tag"
        message={`Delete "${deleteTarget?.name}"? It will be removed from any dishes using it.`}
        confirmLabel="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
