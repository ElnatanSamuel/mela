"use client";

import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import {
  Plus,
  Loader2,
  AlertTriangle,
  GripVertical,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";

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
  { value: "green", label: "Green", class: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20" },
  { value: "red", label: "Red", class: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20" },
  { value: "amber", label: "Amber", class: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20" },
  { value: "blue", label: "Blue", class: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20" },
  { value: "slate", label: "Slate", class: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20" },
];

const ICON_OPTIONS = [
  "🌱", "🥜", "🌶️", "🌾", "🥩", "🧈", "🐟", "⚠️", "🍃", "🔥",
];

export default function DietaryTagManager() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<DietaryTag | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DietaryTag | null>(null);
  const [formData, setFormData] = useState({
    name: "",
    icon: "🌱",
    color: "gray",
    isAllergen: false,
  });

  const { data: tags = [], isLoading } = useQuery<DietaryTag[]>({
    queryKey: ["dietary-tags"],
    queryFn: async () => {
      const res = await fetch("/api/dietary-tags");
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
  });

  const upsertMutation = useMutation({
    mutationFn: async (data: typeof formData) => {
      if (editingTag) {
        const res = await fetch(`/api/dietary-tags/${editingTag.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error("Failed to update");
        return res.json();
      } else {
        const res = await fetch("/api/dietary-tags", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) throw new Error("Failed to create");
        return res.json();
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dietary-tags"] });
      closeModal();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/dietary-tags/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      return res.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["dietary-tags"] }),
  });

  const openModal = (tag?: DietaryTag) => {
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
      setFormData({ name: "", icon: "🌱", color: "gray", isAllergen: false });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingTag(null);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-foreground tracking-tight">
            Dietary & Allergy Tags
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Manage tags for menu items
          </p>
        </div>
        <button
          onClick={() => openModal()}
          className="bg-primary text-primary-foreground px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary/90 transition-all flex items-center gap-2"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Tag
        </button>
      </div>

      {tags.length === 0 ? (
        <div className="text-center py-16 bg-card border border-border rounded-xl">
          <AlertTriangle className="w-8 h-8 text-muted-foreground/30 mx-auto mb-3" />
          <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground">
            No tags created yet
          </p>
          <p className="text-[10px] font-bold text-muted-foreground/60 mt-1">
            Add tags to label menu items with dietary info
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
          {tags.map((tag) => {
            const colorOpt = COLOR_OPTIONS.find((c) => c.value === tag.color) || COLOR_OPTIONS[0];
            return (
              <div
                key={tag.id}
                className={cn(
                  "bg-card border rounded-xl p-4 flex flex-col items-center gap-2 group hover:border-muted-foreground/30 transition-all",
                  tag.isAllergen ? "border-red-200" : "border-border"
                )}
              >
                <div className="flex items-center gap-1.5">
                  <GripVertical className="w-3 h-3 text-muted-foreground/30 opacity-0 group-hover:opacity-100 transition-opacity" />
                  <span className="text-lg">{tag.icon}</span>
                </div>
                <span className="text-xs font-black uppercase tracking-tight text-foreground text-center">
                  {tag.name}
                </span>
                <div className="flex items-center gap-1">
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border",
                      colorOpt.class
                    )}
                  >
                    {tag.color}
                  </span>
                  {tag.isAllergen && (
                    <span className="px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20">
                      allergen
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 mt-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={() => openModal(tag)}
                    className="text-[9px] font-black uppercase tracking-widest text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Edit
                  </button>
                  <button
                    onClick={() => setDeleteTarget(tag)}
                    className="text-[9px] font-black uppercase tracking-widest text-muted-foreground hover:text-red-500 transition-colors"
                  >
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        title={editingTag ? "Edit Tag" : "New Tag"}
        description="Dietary or allergy label"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            upsertMutation.mutate(formData);
          }}
          className="space-y-6"
        >
          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 block">
              Name
            </label>
            <input
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Gluten-Free"
              className="w-full bg-muted border border-border rounded-lg px-4 py-2.5 text-xs font-bold focus:outline-none focus:border-foreground uppercase text-foreground"
            />
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 block">
              Icon
            </label>
            <div className="flex flex-wrap gap-2">
              {ICON_OPTIONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  onClick={() => setFormData({ ...formData, icon })}
                  className={cn(
                    "w-10 h-10 rounded-xl border flex items-center justify-center text-lg transition-all",
                    formData.icon === icon
                      ? "border-foreground bg-foreground/5"
                      : "border-border hover:border-muted-foreground/30"
                  )}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[10px] font-black uppercase tracking-widest text-muted-foreground mb-2 block">
              Color
            </label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setFormData({ ...formData, color: opt.value })}
                  className={cn(
                    "px-3 py-1.5 rounded-full text-[9px] font-black uppercase tracking-widest border transition-all",
                    opt.class,
                    formData.color === opt.value
                      ? "ring-2 ring-foreground ring-offset-2"
                      : ""
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setFormData({ ...formData, isAllergen: !formData.isAllergen })}
              className={cn(
                "w-10 h-6 rounded-full transition-all relative",
                formData.isAllergen ? "bg-red-500" : "bg-muted border border-border"
              )}
            >
              <span
                className={cn(
                  "absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-all",
                  formData.isAllergen ? "left-[18px]" : "left-0.5"
                )}
              />
            </button>
            <div>
              <p className="text-xs font-black text-foreground uppercase tracking-tight">
                Allergen Warning
              </p>
              <p className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">
                Mark as potential allergen
              </p>
            </div>
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={upsertMutation.isPending || !formData.name}
              className="w-full px-6 py-4 bg-primary text-primary-foreground text-[10px] font-black uppercase tracking-widest rounded-lg hover:bg-primary/90 flex justify-center items-center gap-2"
            >
              {upsertMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : editingTag ? (
                "Save Changes"
              ) : (
                "Create Tag"
              )}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteMutation.mutate(deleteTarget.id);
            setDeleteTarget(null);
          }
        }}
        title="Delete Tag"
        message={`Delete "${deleteTarget?.name}"?`}
        confirmLabel="Delete"
        variant="danger"
      />
    </div>
  );
}
