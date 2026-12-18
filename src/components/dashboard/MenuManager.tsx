"use client";

import React, { useState, useRef, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { fetchJson } from "@/lib/fetch-json";
import { formatCurrency, cn } from "@/lib/utils";
import {
  Plus,
  Search,
  Power,
  Loader2,
  Settings2,
  Image as ImageIcon,
  Save,
  Clock,
  Archive,
  FileText,
  Edit2,
  Trash2,
  Tag,
  UtensilsCrossed,
  Flame,
  Leaf,
  Sparkles,
  Upload,
  X,
  ChevronDown,
  Eye,
  EyeOff,
  CheckCircle2,
  Layers,
  Palette,
} from "lucide-react";
import { MENU_TEMPLATES, getMenuTemplate, type MenuTemplateId } from "@/lib/menu-templates";
import MenuManagerSkeleton from "./MenuManagerSkeleton";
import DietaryTagManager from "./DietaryTagManager";
import ActionMenu from "@/components/ui/ActionMenu";
import { Modal } from "@/components/ui/Modal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { useToastStore } from "@/lib/toast-store";

interface MenuVersion {
  id: string;
  name: string;
  status: "draft" | "published" | "archived";
  createdAt: string;
  publishedAt: string | null;
}

interface MenuItem {
  id: string;
  name: string;
  nameAm: string | null;
  price: string;
  description?: string | null;
  descriptionAm?: string | null;
  estimatedPrepTime?: number | null;
  isAvailable: boolean;
  isSpicy: boolean;
  isVegetarian: boolean;
  isDailySpecial: boolean;
  categoryName?: string;
  categoryId: string;
  imageUrl?: string | null;
  dietaryTagIds?: string[];
}

interface DietaryTag {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  color: string | null;
  isAllergen: boolean;
}

interface Category {
  id: string;
  name: string;
  nameAm: string | null;
}

const EMPTY_FORM = {
  name: "",
  nameAm: "",
  price: "",
  categoryId: "",
  description: "",
  descriptionAm: "",
  estimatedPrepTime: "",
  isAvailable: true,
  isSpicy: false,
  isVegetarian: false,
  isDailySpecial: false,
  imageUrl: "",
  dietaryTagIds: [] as string[],
};

export default function MenuManager() {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { addToast } = useToastStore();

  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState<"all" | "available" | "hidden">("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isDietaryModalOpen, setIsDietaryModalOpen] = useState(false);
  const [isVersionModalOpen, setIsVersionModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemToDelete, setItemToDelete] = useState<MenuItem | null>(null);
  const [catToDelete, setCatToDelete] = useState<{ id: string; name: string } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [formData, setFormData] = useState(EMPTY_FORM);

  // Queries
  const { data: menuItems = [], isLoading: itemsLoading } = useQuery<MenuItem[]>({
    queryKey: ["menu-items"],
    queryFn: async () => {
      const res = await fetch("/api/menu");
      if (!res.ok) throw new Error("Failed to fetch menu");
      return res.json();
    },
  });

  const { data: categories = [], isLoading: catsLoading } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch("/api/categories");
      if (!res.ok) throw new Error("Failed to fetch categories");
      return res.json();
    },
  });

  const { data: dietaryTags = [] } = useQuery<DietaryTag[]>({
    queryKey: ["dietary-tags"],
    queryFn: async () => {
      const res = await fetch("/api/dietary-tags");
      if (!res.ok) return [];
      return res.json();
    },
  });

  const { data: authInfo, isLoading: authLoading } = useQuery({
    queryKey: ["auth-me"],
    queryFn: async () => {
      const res = await fetch("/api/auth/me");
      if (!res.ok) return null;
      return res.json();
    },
  });

  const { data: versions = [] } = useQuery<MenuVersion[]>({
    queryKey: ["menu-versions"],
    queryFn: () => fetchJson("/api/menu/versions"),
  });

  const { data: hotelSettings } = useQuery<{ menuTemplate?: MenuTemplateId }>({
    queryKey: ["hotel-settings"],
    queryFn: () => fetchJson("/api/hotel-settings"),
  });
  const activeTemplate = hotelSettings?.menuTemplate || "classic";
  const tpl = getMenuTemplate(activeTemplate);

  const templateMutation = useMutation({
    mutationFn: async (menuTemplate: MenuTemplateId) => {
      const res = await fetch("/api/hotel-settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menuTemplate }),
      });
      if (!res.ok) throw new Error("Failed to save template");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["hotel-settings"] });
      addToast("Guest menu template updated", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const userRole = authInfo?.role || "waiter";
  const isManager = ["owner", "manager", "platform_admin"].includes(userRole);

  // Image Upload
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      setIsUploading(true);
      const uploadForm = new FormData();
      uploadForm.append("file", file);
      uploadForm.append("path", "menu");
      const res = await fetch("/api/upload", { method: "POST", body: uploadForm });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");
      setFormData((prev) => ({ ...prev, imageUrl: data.url }));
      addToast("Image uploaded", "success");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      addToast(msg, "error");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Mutations
  const parseError = async (res: Response, fallback: string) => {
    const data = await res.json().catch(() => ({}));
    return data?.error || fallback;
  };

  const toggleMutation = useMutation({
    mutationFn: async ({ id, isAvailable }: { id: string; isAvailable: boolean }) => {
      const res = await fetch(`/api/menu/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isAvailable }),
      });
      if (!res.ok) throw new Error(await parseError(res, "Failed to update visibility"));
      return res.json();
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["menu-items"] });
      addToast(vars.isAvailable ? "Dish is now visible" : "Dish hidden from menu", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/menu/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await parseError(res, "Failed to delete dish"));
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu-items"] });
      setItemToDelete(null);
      addToast("Dish deleted", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const upsertMutation = useMutation({
    mutationFn: async (data: typeof EMPTY_FORM) => {
      const url = editingItem ? `/api/menu/${editingItem.id}` : "/api/menu";
      const method = editingItem ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(await parseError(res, "Failed to save dish"));
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["menu-items"] });
      closeModal();
      addToast(editingItem ? "Dish updated" : "Dish added", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const addCategoryMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await fetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim() }),
      });
      if (!res.ok) throw new Error(await parseError(res, "Failed to add category"));
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      setNewCategoryName("");
      addToast("Category added", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/categories/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(await parseError(res, "Failed to delete category"));
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["categories"] });
      queryClient.invalidateQueries({ queryKey: ["menu-items"] });
      setCatToDelete(null);
      addToast("Category deleted", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const saveVersionMutation = useMutation({
    mutationFn: async ({ name, status }: { name: string; status: "draft" | "published" }) => {
      const res = await fetch("/api/menu/versions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, status }),
      });
      if (!res.ok) throw new Error(await parseError(res, "Failed to save snapshot"));
      return res.json();
    },
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["menu-versions"] });
      addToast(vars.status === "published" ? "Menu published" : "Draft saved", "success");
    },
    onError: (err: Error) => addToast(err.message, "error"),
  });

  const openModal = (item?: MenuItem) => {
    if (!isManager) return;
    if (!item && categories.length === 0) {
      addToast("Create a category first before adding a dish.", "error");
      setIsCategoryModalOpen(true);
      return;
    }
    if (item) {
      setEditingItem(item);
      setFormData({
        name: item.name,
        nameAm: item.nameAm || "",
        price: item.price,
        categoryId: item.categoryId,
        description: item.description || "",
        descriptionAm: item.descriptionAm || "",
        estimatedPrepTime: item.estimatedPrepTime != null ? String(item.estimatedPrepTime) : "",
        isAvailable: item.isAvailable,
        isSpicy: item.isSpicy,
        isVegetarian: item.isVegetarian,
        isDailySpecial: item.isDailySpecial,
        imageUrl: item.imageUrl || "",
        dietaryTagIds: item.dietaryTagIds || [],
      });
    } else {
      setEditingItem(null);
      setFormData({
        ...EMPTY_FORM,
        categoryId: activeCategory !== "all" ? activeCategory : categories[0]?.id || "",
      });
    }
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingItem(null);
  };

  const stats = useMemo(() => {
    const total = menuItems.length;
    const available = menuItems.filter((i) => i.isAvailable).length;
    const hidden = total - available;
    const specials = menuItems.filter((i) => i.isDailySpecial).length;
    return { total, available, hidden, specials };
  }, [menuItems]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of menuItems) {
      map[item.categoryId] = (map[item.categoryId] || 0) + 1;
    }
    return map;
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return menuItems.filter((item) => {
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        (item.nameAm && item.nameAm.toLowerCase().includes(q)) ||
        (item.description && item.description.toLowerCase().includes(q));
      const matchesCat = activeCategory === "all" || item.categoryId === activeCategory;
      const matchesAvail =
        availabilityFilter === "all" ||
        (availabilityFilter === "available" && item.isAvailable) ||
        (availabilityFilter === "hidden" && !item.isAvailable);
      return matchesSearch && matchesCat && matchesAvail;
    });
  }, [menuItems, search, activeCategory, availabilityFilter]);

  const groupedItems = useMemo(() => {
    return categories
      .map((cat) => ({
        ...cat,
        items: filteredItems.filter((item) => item.categoryId === cat.id),
      }))
      .filter((group) => group.items.length > 0 || (activeCategory === group.id && !search && availabilityFilter === "all"));
  }, [categories, filteredItems, activeCategory, search, availabilityFilter]);

  if (itemsLoading || catsLoading || authLoading) return <MenuManagerSkeleton />;

  return (
    <div className="space-y-6 animate-in fade-in duration-300 pb-12">
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Menu</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Manage dishes, prices, categories, and guest visibility.
          </p>
        </div>

        {isManager && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsTemplateModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 bg-card border border-border rounded-lg text-xs font-semibold text-foreground hover:bg-muted transition-colors"
            >
              <Palette className="w-3.5 h-3.5 text-muted-foreground" />
              {tpl.name}
            </button>
            <button
              type="button"
              onClick={() => openModal()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:bg-primary/90 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Dish
            </button>
            <ActionMenu
              actions={[
                {
                  label: "Categories",
                  icon: <Settings2 className="w-3.5 h-3.5 text-muted-foreground" />,
                  onClick: () => setIsCategoryModalOpen(true),
                },
                {
                  label: "Dietary Tags",
                  icon: <Tag className="w-3.5 h-3.5 text-muted-foreground" />,
                  onClick: () => setIsDietaryModalOpen(true),
                },
                {
                  label: versions.length > 0 ? `Versions (${versions.length})` : "Versions",
                  icon: <Clock className="w-3.5 h-3.5 text-muted-foreground" />,
                  onClick: () => setIsVersionModalOpen(true),
                },
                {
                  label: saveVersionMutation.isPending ? "Publishing..." : "Publish Snapshot",
                  icon: <FileText className="w-3.5 h-3.5 text-emerald-600" />,
                  onClick: () =>
                    saveVersionMutation.mutate({
                      name: `v${versions.length + 1}`,
                      status: "published",
                    }),
                },
              ]}
            />
          </div>
        )}
      </div>

      {/* Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Total Dishes
            </p>
            <p className="text-2xl font-bold text-foreground tabular-nums mt-1">{stats.total}</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
            <UtensilsCrossed className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Visible
            </p>
            <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums mt-1">
              {stats.available}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-600 dark:text-emerald-400">
            <Eye className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Hidden
            </p>
            <p className="text-2xl font-bold text-foreground tabular-nums mt-1">{stats.hidden}</p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-muted flex items-center justify-center text-muted-foreground">
            <EyeOff className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              Daily Specials
            </p>
            <p className="text-2xl font-bold text-amber-600 dark:text-amber-400 tabular-nums mt-1">
              {stats.specials}
            </p>
          </div>
          <div className="w-9 h-9 rounded-lg bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400">
            <Sparkles className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Filter & Category Toolbar */}
      <div className="bg-card border border-border rounded-xl p-3.5 space-y-3 sticky top-1 z-20">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex-1 min-w-[220px] relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
            <input
              type="text"
              placeholder="Search dishes by name or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-background border border-border rounded-lg py-2 pl-9 pr-8 text-sm focus:outline-none focus:border-primary transition-colors text-foreground placeholder:text-muted-foreground"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Availability segmented control */}
          <div className="inline-flex bg-muted p-0.5 rounded-lg border border-border">
            {(
              [
                { id: "all", label: "All" },
                { id: "available", label: "Visible" },
                { id: "hidden", label: "Hidden" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setAvailabilityFilter(tab.id)}
                className={cn(
                  "px-3 py-1.5 rounded-md text-xs font-semibold transition-all",
                  availabilityFilter === tab.id
                    ? "bg-card text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Pills */}
        {categories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={cn(
                "px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border",
                activeCategory === "all"
                  ? "bg-foreground text-background border-foreground"
                  : "bg-background text-muted-foreground border-border hover:text-foreground"
              )}
            >
              All Categories
              <span className="ml-1.5 opacity-70 tabular-nums">{menuItems.length}</span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors border",
                  activeCategory === cat.id
                    ? "bg-foreground text-background border-foreground"
                    : "bg-background text-muted-foreground border-border hover:text-foreground"
                )}
              >
                {cat.name}
                <span className="ml-1.5 opacity-70 tabular-nums">
                  {categoryCounts[cat.id] || 0}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Menu Content */}
      {groupedItems.length === 0 ? (
        <div className="py-16 px-6 text-center border-2 border-dashed border-border rounded-xl bg-card/50">
          <UtensilsCrossed className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="text-sm font-semibold text-foreground">
            {menuItems.length === 0
              ? "Your menu is empty"
              : "No dishes match your filters"}
          </p>
          <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
            {menuItems.length === 0
              ? "Add a category and your first dish to start taking orders."
              : "Try clearing your search or switching category filters."}
          </p>
          {isManager && menuItems.length === 0 && (
            <div className="mt-5 flex items-center justify-center gap-2">
              {categories.length === 0 && (
                <button
                  type="button"
                  onClick={() => setIsCategoryModalOpen(true)}
                  className="px-4 py-2 bg-card border border-border rounded-lg text-xs font-semibold text-foreground hover:bg-muted transition-colors"
                >
                  Add Category
                </button>
              )}
              <button
                type="button"
                onClick={() => openModal()}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-primary text-primary-foreground rounded-lg text-xs font-semibold hover:bg-primary/90 transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add First Dish
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-card border border-border rounded-xl p-5 sm:p-8 space-y-9">
          {groupedItems.map((group) => (
            <section key={group.id}>
              <div className="mb-3 flex items-center justify-between gap-3">
                <h2
                  className={cn(
                    tpl.sectionHeaderStyle === "pill" &&
                      "inline-block bg-foreground text-background px-4 py-1 rounded-full text-xs font-bold uppercase tracking-widest",
                    tpl.sectionHeaderStyle === "ribbon" &&
                      "inline-block bg-primary text-primary-foreground px-4 py-1 rounded text-xs font-bold uppercase tracking-widest",
                    tpl.sectionHeaderStyle === "accent" &&
                      "text-base font-bold uppercase tracking-wider text-primary border-b-2 border-primary/30 pb-1.5 flex-1",
                    tpl.sectionHeaderStyle === "rule" &&
                      "text-lg font-bold tracking-tight text-foreground border-b border-border pb-1.5 flex-1"
                  )}
                >
                  {group.name}
                </h2>
                <span className="text-xs font-semibold text-muted-foreground bg-muted px-2 py-0.5 rounded border border-border tabular-nums shrink-0">
                  {group.items.length}
                </span>
              </div>

              {group.items.length === 0 ? (
                <div className="py-8 text-center border border-dashed border-border rounded-xl text-xs text-muted-foreground">
                  No dishes in this category yet.
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {group.items.map((item) => {
                    const isToggling =
                      toggleMutation.isPending && toggleMutation.variables?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className="py-3.5 flex items-start gap-3.5"
                      >
                        {item.imageUrl && (
                          <div className={cn("w-14 h-14 rounded-lg overflow-hidden shrink-0 border border-border bg-muted", !item.isAvailable && "opacity-50")}>
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          {/* Top Line: Name ........ Price + Actions */}
                          <div className="flex items-center gap-2.5">
                            <div className={cn("flex items-baseline gap-2 min-w-0", !item.isAvailable && "opacity-50")}>
                              <h3 className="font-bold text-[15px] leading-snug text-foreground truncate">
                                {item.name}
                              </h3>
                              {item.nameAm && (
                                <span className="text-xs text-muted-foreground shrink-0">
                                  {item.nameAm}
                                </span>
                              )}
                            </div>

                            <span className={cn("flex-1 min-w-[16px] self-end mb-1.5 border-b border-dotted border-border", !item.isAvailable && "opacity-50")} />

                            <div className="flex items-center gap-2 shrink-0">
                              <span className={cn("text-[15px] font-bold text-foreground tabular-nums whitespace-nowrap", !item.isAvailable && "opacity-50")}>
                                {formatCurrency(item.price)}
                              </span>

                              {isManager && (
                                <div className="flex items-center gap-1.5 pl-1">
                                  <button
                                    type="button"
                                    disabled={isToggling}
                                    onClick={() =>
                                      toggleMutation.mutate({
                                        id: item.id,
                                        isAvailable: !item.isAvailable,
                                      })
                                    }
                                    className={cn(
                                      "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors disabled:opacity-60",
                                      item.isAvailable
                                        ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20"
                                        : "bg-muted text-muted-foreground border-border hover:text-foreground"
                                    )}
                                  >
                                    {isToggling ? (
                                      <Loader2 className="w-3 h-3 animate-spin" />
                                    ) : (
                                      <Power className="w-3 h-3" />
                                    )}
                                    {item.isAvailable ? "Visible" : "Hidden"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openModal(item)}
                                    title="Edit dish"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border border-border bg-background text-foreground hover:bg-muted transition-colors"
                                  >
                                    <Edit2 className="w-3 h-3" />
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setItemToDelete(item)}
                                    title="Delete dish"
                                    className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          <div className={cn(!item.isAvailable && "opacity-50")}>
                            {item.description && (
                              <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                                {item.description}
                              </p>
                            )}

                            {(item.isDailySpecial || item.isSpicy || item.isVegetarian || item.estimatedPrepTime != null) && (
                              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                                {item.isDailySpecial && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-400">
                                    <Sparkles className="w-2.5 h-2.5" />
                                    Special
                                  </span>
                                )}
                                {item.isSpicy && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-500/15 text-red-700 dark:text-red-400">
                                    <Flame className="w-2.5 h-2.5" />
                                    Spicy
                                  </span>
                                )}
                                {item.isVegetarian && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400">
                                    <Leaf className="w-2.5 h-2.5" />
                                    Veg
                                  </span>
                                )}
                                {item.estimatedPrepTime != null && (
                                  <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                    <Clock className="w-3 h-3" />
                                    {item.estimatedPrepTime}m
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {/* Category Management Modal */}
      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title="Categories"
        description="Add or remove menu sections"
      >
        <div className="space-y-5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (newCategoryName.trim()) addCategoryMutation.mutate(newCategoryName);
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              placeholder="New category name..."
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              className="flex-1 bg-background border border-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-primary text-foreground"
            />
            <button
              type="submit"
              disabled={!newCategoryName.trim() || addCategoryMutation.isPending}
              className="inline-flex items-center gap-1.5 bg-primary text-primary-foreground px-4 py-2 rounded-lg font-semibold text-xs hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {addCategoryMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              Add
            </button>
          </form>

          <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
            {categories.length === 0 ? (
              <div className="py-8 text-center border border-dashed border-border rounded-xl">
                <Layers className="w-7 h-7 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-xs text-muted-foreground">No categories yet</p>
              </div>
            ) : (
              categories.map((cat) => (
                <div
                  key={cat.id}
                  className="flex justify-between items-center px-3.5 py-2.5 bg-muted/50 rounded-lg border border-border hover:border-muted-foreground/30 transition-colors"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-foreground text-sm">{cat.name}</span>
                    <span className="text-[11px] font-medium text-muted-foreground bg-background px-2 py-0.5 rounded border border-border tabular-nums">
                      {categoryCounts[cat.id] || 0} items
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCatToDelete({ id: cat.id, name: cat.name })}
                    title="Delete category"
                    className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Create / Edit Dish Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={closeModal}
        size="lg"
        title={editingItem ? `Edit "${editingItem.name}"` : "Add New Dish"}
        description={
          editingItem
            ? "Update dish details, pricing, and availability"
            : "Fill in the details below to add a dish to your menu"
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            upsertMutation.mutate(formData);
          }}
          className="space-y-6"
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImageUpload}
            accept="image/*"
            className="hidden"
          />

          {/* Top Grid: Photo + Core Info */}
          <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6">
            {/* Photo & Availability Column */}
            <div className="space-y-3">
              <div
                onClick={() => !isUploading && fileInputRef.current?.click()}
                className={cn(
                  "relative aspect-square w-full bg-muted/60 border-2 border-dashed border-border rounded-xl flex flex-col items-center justify-center cursor-pointer hover:border-primary/60 transition-all overflow-hidden group",
                  formData.imageUrl && "border-solid border-border"
                )}
              >
                {isUploading ? (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Loader2 className="w-6 h-6 animate-spin text-primary" />
                    <span className="text-xs font-medium">Uploading...</span>
                  </div>
                ) : formData.imageUrl ? (
                  <>
                    <img
                      src={formData.imageUrl}
                      className="w-full h-full object-cover"
                      alt="Dish preview"
                    />
                    <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white text-neutral-900 rounded-lg text-xs font-semibold">
                        <Upload className="w-3.5 h-3.5" />
                        Change
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 p-4 text-center">
                    <div className="w-10 h-10 rounded-full bg-background border border-border flex items-center justify-center text-muted-foreground group-hover:text-primary transition-colors">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-semibold text-foreground">Upload photo</span>
                    <span className="text-[11px] text-muted-foreground">PNG, JPG up to 5MB</span>
                  </div>
                )}
              </div>

              {formData.imageUrl && (
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, imageUrl: "" })}
                  className="w-full py-1.5 text-xs font-medium text-muted-foreground hover:text-destructive transition-colors"
                >
                  Remove photo
                </button>
              )}

              {/* Availability Toggle */}
              <button
                type="button"
                onClick={() => setFormData({ ...formData, isAvailable: !formData.isAvailable })}
                className={cn(
                  "w-full p-3 rounded-xl border text-left transition-all flex items-center justify-between gap-2",
                  formData.isAvailable
                    ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-400"
                    : "bg-muted/60 border-border text-muted-foreground"
                )}
              >
                <div className="flex items-center gap-2">
                  {formData.isAvailable ? (
                    <Eye className="w-4 h-4 shrink-0" />
                  ) : (
                    <EyeOff className="w-4 h-4 shrink-0" />
                  )}
                  <div>
                    <p className="text-xs font-bold leading-none">
                      {formData.isAvailable ? "Visible" : "Hidden"}
                    </p>
                    <p className="text-[10px] opacity-80 mt-0.5">
                      {formData.isAvailable ? "Shown to guests" : "Off the menu"}
                    </p>
                  </div>
                </div>
                <div
                  className={cn(
                    "w-8 h-4.5 rounded-full p-0.5 transition-colors flex items-center",
                    formData.isAvailable ? "bg-emerald-600 justify-end" : "bg-border justify-start"
                  )}
                >
                  <div className="w-3.5 h-3.5 rounded-full bg-white" />
                </div>
              </button>
            </div>

            {/* Core Details Column */}
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">
                    Dish Name <span className="text-destructive">*</span>
                  </label>
                  <input
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Doro Wat"
                    className="w-full bg-background border border-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-primary text-foreground"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">
                    Amharic Name
                  </label>
                  <input
                    value={formData.nameAm}
                    onChange={(e) => setFormData({ ...formData, nameAm: e.target.value })}
                    placeholder="e.g. ዶሮ ወጥ"
                    className="w-full bg-background border border-border rounded-lg px-3.5 py-2 text-sm focus:outline-none focus:border-primary text-foreground"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">
                    Price <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <input
                      required
                      type="number"
                      min="0"
                      step="0.01"
                      value={formData.price}
                      onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                      placeholder="0.00"
                      className="w-full bg-background border border-border rounded-lg pl-3.5 pr-12 py-2 text-sm font-semibold tabular-nums focus:outline-none focus:border-primary text-foreground [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-muted-foreground">
                      ETB
                    </span>
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">
                    Category <span className="text-destructive">*</span>
                  </label>
                  <div className="relative">
                    <select
                      required
                      value={formData.categoryId}
                      onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                      className="w-full bg-background border border-border rounded-lg pl-3.5 pr-8 py-2 text-sm focus:outline-none focus:border-primary appearance-none text-foreground cursor-pointer"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-muted-foreground absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">
                    Prep Time
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min="0"
                      value={formData.estimatedPrepTime}
                      onChange={(e) =>
                        setFormData({ ...formData, estimatedPrepTime: e.target.value })
                      }
                      placeholder="15"
                      className="w-full bg-background border border-border rounded-lg pl-3.5 pr-10 py-2 text-sm tabular-nums focus:outline-none focus:border-primary text-foreground"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-muted-foreground">
                      min
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">
                    Description
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Ingredients, portion size, or notes..."
                    rows={4}
                    className="w-full bg-background border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-primary text-foreground resize-y"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-foreground mb-1.5 block">
                    Description (Amharic)
                  </label>
                  <textarea
                    value={formData.descriptionAm}
                    onChange={(e) => setFormData({ ...formData, descriptionAm: e.target.value })}
                    placeholder="Optional Amharic description..."
                    rows={4}
                    className="w-full bg-background border border-border rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-primary text-foreground resize-y"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Highlights */}
          <div className="pt-2 border-t border-border space-y-3">
            <label className="text-xs font-semibold text-foreground block">
              Dish Highlights
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {(
                [
                  {
                    key: "isDailySpecial",
                    label: "Daily Special",
                    icon: Sparkles,
                    activeClass:
                      "bg-amber-500/10 border-amber-500/40 text-amber-700 dark:text-amber-400",
                  },
                  {
                    key: "isSpicy",
                    label: "Spicy",
                    icon: Flame,
                    activeClass:
                      "bg-red-500/10 border-red-500/40 text-red-700 dark:text-red-400",
                  },
                  {
                    key: "isVegetarian",
                    label: "Vegetarian",
                    icon: Leaf,
                    activeClass:
                      "bg-emerald-500/10 border-emerald-500/40 text-emerald-700 dark:text-emerald-400",
                  },
                ] as const
              ).map(({ key, label, icon: Icon, activeClass }) => {
                const active = formData[key];
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setFormData({ ...formData, [key]: !active })}
                    className={cn(
                      "flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all",
                      active
                        ? activeClass
                        : "bg-background border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="w-4 h-4" />
                      {label}
                    </span>
                    {active && <CheckCircle2 className="w-4 h-4" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dietary Tags */}
          {dietaryTags.length > 0 && (
            <div className="pt-2 border-t border-border space-y-2.5">
              <label className="text-xs font-semibold text-foreground block">
                Dietary Tags & Allergens
              </label>
              <div className="flex flex-wrap gap-2">
                {dietaryTags.map((tag) => {
                  const selected = formData.dietaryTagIds.includes(tag.id);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      onClick={() => {
                        setFormData({
                          ...formData,
                          dietaryTagIds: selected
                            ? formData.dietaryTagIds.filter((id) => id !== tag.id)
                            : [...formData.dietaryTagIds, tag.id],
                        });
                      }}
                      className={cn(
                        "px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all",
                        selected
                          ? "bg-foreground text-background border-foreground"
                          : "bg-background text-muted-foreground border-border hover:text-foreground"
                      )}
                    >
                      {tag.icon && <span className="mr-1">{tag.icon}</span>}
                      {tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-border">
            <button
              type="button"
              onClick={closeModal}
              disabled={upsertMutation.isPending}
              className="px-4 py-2.5 rounded-lg border border-border text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={upsertMutation.isPending || isUploading}
              className="inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground text-xs font-semibold rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors min-w-[130px]"
            >
              {upsertMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : editingItem ? (
                "Save Changes"
              ) : (
                "Create Dish"
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* Version History Modal */}
      <Modal
        isOpen={isVersionModalOpen}
        onClose={() => setIsVersionModalOpen(false)}
        title="Menu Versions"
        description="Save a draft or view published menu snapshots"
      >
        <div className="space-y-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() =>
                saveVersionMutation.mutate({
                  name: `Draft ${new Date().toLocaleDateString()}`,
                  status: "draft",
                })
              }
              disabled={saveVersionMutation.isPending}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-muted border border-border rounded-lg text-xs font-semibold text-foreground hover:bg-muted/80 disabled:opacity-50 transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              Save Draft
            </button>
            <button
              type="button"
              onClick={() =>
                saveVersionMutation.mutate({
                  name: `v${versions.length + 1}`,
                  status: "published",
                })
              }
              disabled={saveVersionMutation.isPending}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" />
              Publish Snapshot
            </button>
          </div>

          <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
            {versions.length === 0 ? (
              <div className="text-center py-8 border border-dashed border-border rounded-xl">
                <Archive className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-xs font-semibold text-muted-foreground">
                  No versions saved yet
                </p>
              </div>
            ) : (
              versions.map((v) => (
                <div
                  key={v.id}
                  className="flex items-center justify-between p-3.5 bg-muted/50 rounded-xl border border-border"
                >
                  <div>
                    <p className="text-sm font-bold text-foreground">{v.name}</p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      {new Date(v.createdAt).toLocaleDateString()} at{" "}
                      {new Date(v.createdAt).toLocaleTimeString()}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold border capitalize",
                      v.status === "published" &&
                        "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20",
                      v.status === "draft" &&
                        "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
                      v.status === "archived" && "bg-muted text-muted-foreground border-border"
                    )}
                  >
                    {v.status === "published" && <FileText className="w-3 h-3" />}
                    {v.status === "draft" && <Save className="w-3 h-3" />}
                    {v.status === "archived" && <Archive className="w-3 h-3" />}
                    {v.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </Modal>

      {/* Dietary Tags Modal */}
      <Modal
        isOpen={isDietaryModalOpen}
        onClose={() => setIsDietaryModalOpen(false)}
        size="lg"
        title="Dietary & Allergy Tags"
        description="Create and manage tags for menu items"
      >
        <DietaryTagManager embedded />
      </Modal>

      {/* Menu Template Modal */}
      <Modal
        isOpen={isTemplateModalOpen}
        onClose={() => setIsTemplateModalOpen(false)}
        size="lg"
        title="Guest Menu Template"
        description="Choose how your menu looks when guests scan a table QR code"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Object.values(MENU_TEMPLATES).map((tpl) => {
            const isSelected = activeTemplate === tpl.id;
            const isSavingThis =
              templateMutation.isPending && templateMutation.variables === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                disabled={templateMutation.isPending}
                onClick={() => templateMutation.mutate(tpl.id)}
                className={cn(
                  "relative text-left border rounded-xl p-3 transition-all cursor-pointer",
                  isSelected
                    ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                    : "border-border bg-card hover:border-foreground/30",
                  templateMutation.isPending && !isSavingThis && "opacity-55",
                )}
              >
                {/* Mini Menu Preview */}
                <div
                  className={cn(
                    "rounded-lg p-3 border mb-3 space-y-2",
                    tpl.pageBg,
                    tpl.headerBorder,
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className={cn("text-[10px] font-bold uppercase tracking-wider", tpl.textPrimary)}>
                      Main Menu
                    </span>
                    <span className={cn("text-[9px] px-1.5 py-0.5 rounded", tpl.badgeClass)}>
                      {tpl.layout === "photo_cards"
                        ? "Cards"
                        : tpl.layout === "compact_grid"
                        ? "2-Col Grid"
                        : tpl.layout === "editorial_rows"
                        ? "Editorial"
                        : tpl.layout === "dark_board"
                        ? "Board"
                        : "Classic"}
                    </span>
                  </div>
                  <div className={cn("text-[10px]", tpl.sectionTitleClass)}>
                    Starters
                  </div>

                  {tpl.layout === "compact_grid" ? (
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { name: "Doro Wat", price: "450" },
                        { name: "Tibs", price: "520" },
                      ].map((d) => (
                        <div key={d.name} className={cn("rounded border p-1.5 space-y-1", tpl.sheetSurface)}>
                          <p className={cn("text-[9px] font-bold truncate", tpl.textPrimary)}>{d.name}</p>
                          <p className={cn("text-[9px]", tpl.priceClass)}>ETB {d.price}</p>
                        </div>
                      ))}
                    </div>
                  ) : tpl.layout === "photo_cards" ? (
                    <div className={cn("rounded-lg border overflow-hidden", tpl.sheetSurface)}>
                      <div className="h-7 bg-current/10 flex items-center justify-end px-2">
                        <span className={cn("text-[8px] px-1.5 py-0.5 rounded-full font-bold", tpl.cartBarClass)}>
                          ETB 450
                        </span>
                      </div>
                      <div className="p-1.5 flex items-center justify-between">
                        <span className={cn("text-[9px] font-bold", tpl.textPrimary)}>Doro Wat</span>
                        <span className={cn("text-[8px] px-1.5 py-0.5 rounded-full font-bold", tpl.addBtnClass)}>+ Add</span>
                      </div>
                    </div>
                  ) : tpl.layout === "editorial_rows" ? (
                    <div className={cn("rounded-lg border p-2 flex items-center justify-between gap-2", tpl.sheetSurface)}>
                      <div className="space-y-1 min-w-0">
                        <p className={cn("text-[9px] font-black", tpl.textPrimary)}>Doro Wat</p>
                        <span className={cn("inline-block text-[8px] px-1.5 py-0.5 rounded font-bold", tpl.badgeClass)}>
                          ETB 450
                        </span>
                      </div>
                      <div className="w-8 h-8 rounded bg-current/10 shrink-0" />
                    </div>
                  ) : tpl.layout === "dark_board" ? (
                    <div className="space-y-1.5">
                      <div className={cn("rounded border border-l-2 p-1.5 flex items-center justify-between", tpl.sheetSurface)}>
                        <span className={cn("text-[9px] font-bold", tpl.textPrimary)}>Doro Wat</span>
                        <span className={cn("text-[9px]", tpl.priceClass)}>ETB 450</span>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex items-baseline gap-1.5 text-[10px]">
                        <span className={cn("font-bold", tpl.textPrimary)}>Doro Wat</span>
                        <span className={cn("flex-1", tpl.leaderClass)} />
                        <span className={tpl.priceClass}>ETB 450</span>
                      </div>
                      <div className="flex items-baseline gap-1.5 text-[10px]">
                        <span className={cn("font-bold", tpl.textPrimary)}>Tibs</span>
                        <span className={cn("flex-1", tpl.leaderClass)} />
                        <span className={tpl.priceClass}>ETB 520</span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">{tpl.name}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{tpl.tagline}</p>
                  </div>
                  {isSavingThis ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-primary shrink-0">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Saving...
                    </span>
                  ) : isSelected ? (
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary shrink-0">
                      Active
                    </span>
                  ) : null}
                </div>
              </button>
            );
          })}
        </div>
      </Modal>

      {/* Delete Dish Confirmation */}
      <ConfirmModal
        isOpen={!!itemToDelete}
        onClose={() => setItemToDelete(null)}
        onConfirm={() => {
          if (itemToDelete) deleteMutation.mutate(itemToDelete.id);
        }}
        title="Delete Dish"
        message={`Delete "${itemToDelete?.name}" from your menu?`}
        confirmLabel="Delete Dish"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />

      {/* Delete Category Confirmation */}
      <ConfirmModal
        isOpen={!!catToDelete}
        onClose={() => setCatToDelete(null)}
        onConfirm={() => {
          if (catToDelete) deleteCategoryMutation.mutate(catToDelete.id);
        }}
        title="Delete Category"
        message={`Delete "${catToDelete?.name}" and all its items?`}
        confirmLabel="Delete Category"
        variant="danger"
        isLoading={deleteCategoryMutation.isPending}
      />
    </div>
  );
}
