"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Loader2,
  ShieldCheck,
  Mail,
  Lock,
  LayoutDashboard,
  Image as ImageIcon,
  Upload,
  Eye,
  Settings,
  Edit2,
  Trash2,
} from "lucide-react";
import { createHotel, updateHotel, deleteHotel } from "@/lib/actions";
import { Modal } from "@/components/ui/Modal";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import ActionMenu from "@/components/ui/ActionMenu";
import { useToastStore } from "@/lib/toast-store";

interface Hotel {
  id: string;
  name: string;
  slug: string;
  location: string | null;
  phone: string | null;
  logoUrl: string | null;
  bannerUrl: string | null;
  vatNumber: string | null;
  status?: string;
  subscriptionPlan?: string;
  subscriptionPlanId?: string | null;
  subscriptionExpiresAt?: Date | null;
  businessLicenseNumber?: string | null;
  businessLicenseUrl?: string | null;
  applicantName?: string | null;
  applicantEmail?: string | null;
  settings?: {
    vatRate: number;
    serviceChargeRate: number;
  };
}

interface AdminPlanOption {
  id: string;
  name: string;
  price: string;
  billingCycle: string;
  isActive: boolean;
}

export function HotelModal({
  isOpen,
  onClose,
  hotel,
  onSuccess,
}: {
  isOpen: boolean;
  onClose: () => void;
  hotel?: Hotel | null;
  onSuccess?: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { addToast } = useToastStore();
  const [name, setName] = useState(hotel?.name || "");
  const [slug, setSlug] = useState(hotel?.slug || "");
  const [logoPreview, setLogoPreview] = useState<string | null>(
    hotel?.logoUrl || null,
  );
  const [bannerPreview, setBannerPreview] = useState<string | null>(
    hotel?.bannerUrl || null,
  );
  const [plans, setPlans] = useState<AdminPlanOption[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(
    hotel?.subscriptionPlanId || "",
  );
  const [licenseFileName, setLicenseFileName] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetch("/api/admin/subscription-plans")
      .then((r) => (r.ok ? r.json() : []))
      .then((data: AdminPlanOption[]) => {
        if (Array.isArray(data)) {
          const active = data.filter((p) => p.isActive);
          setPlans(active);
          if (!hotel && active.length > 0 && !selectedPlanId) {
            setSelectedPlanId(active[0].id);
          }
        }
      })
      .catch(() => {});
  }, [isOpen]);

  useEffect(() => {
    if (hotel) {
      setName(hotel.name);
      setSlug(hotel.slug);
      setLogoPreview(hotel.logoUrl);
      setBannerPreview(hotel.bannerUrl);
      setSelectedPlanId(hotel.subscriptionPlanId || "");
      setLicenseFileName(null);
    } else {
      setName("");
      setSlug("");
      setLogoPreview(null);
      setBannerPreview(null);
      setSelectedPlanId("");
      setLicenseFileName(null);
    }
  }, [hotel, isOpen]);

  useEffect(() => {
    if (!hotel && name) {
      const generatedSlug = name
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, "")
        .replace(/\s+/g, "-")
        .replace(/-+/g, "-");
      setSlug(generatedSlug);
    }
  }, [name, hotel]);

  const handleFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    setPreview: (url: string | null) => void,
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    const formData = new FormData(e.currentTarget);
    try {
      if (hotel) {
        await updateHotel(hotel.id, formData);
        addToast("Hotel updated", "success");
      } else {
        await createHotel(formData);
        addToast("Hotel created", "success");
      }
      router.refresh();
      onSuccess?.();
      onClose();
    } catch (err: any) {
      addToast(err.message || "Failed to save hotel", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={hotel ? "Edit Hotel" : "Add Hotel"}
      description={hotel ? `Update settings for ${hotel.name}` : "Create a new hotel and owner account"}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="space-y-5 max-h-[65vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Hotel Name
              </label>
              <input
                name="name"
                required
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Hilton Addis"
                className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground">
                Slug {hotel && "(Read only)"}
              </label>
              <input
                name="slug"
                required
                readOnly={!!hotel}
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                placeholder="hilton-addis"
                className={`w-full px-3 py-2 border border-border rounded-md text-sm focus:outline-none focus:border-foreground ${
                  hotel ? "bg-muted text-muted-foreground" : "bg-background text-foreground"
                }`}
              />
            </div>
          </div>

          {!hotel ? (
            <div className="space-y-3 pt-4 border-t border-border">
              <h4 className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-primary" />
                Owner &amp; Login
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Owner Name
                  </label>
                  <input
                    name="applicantName"
                    type="text"
                    placeholder="Full name"
                    className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Owner Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      name="adminEmail"
                      required
                      type="email"
                      placeholder="manager@hotel.com"
                      className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <input
                      name="adminPassword"
                      required
                      type="text"
                      placeholder="••••••••"
                      className="w-full pl-9 pr-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                    />
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 pt-4 border-t border-border">
              <h4 className="text-xs font-semibold text-foreground">Owner Contact</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Owner Name
                  </label>
                  <input
                    name="applicantName"
                    defaultValue={hotel.applicantName || ""}
                    type="text"
                    placeholder="Full name"
                    className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-muted-foreground">
                    Owner Email
                  </label>
                  <input
                    name="applicantEmail"
                    defaultValue={hotel.applicantEmail || ""}
                    type="email"
                    placeholder="manager@hotel.com"
                    className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="space-y-3 pt-4 border-t border-border">
            <h4 className="text-xs font-semibold text-foreground">Subscription &amp; Business License</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Subscription Plan
                </label>
                {plans.length > 0 ? (
                  <select
                    name="subscriptionPlanId"
                    value={selectedPlanId}
                    onChange={(e) => setSelectedPlanId(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground cursor-pointer"
                  >
                    <option value="">Standard (Default)</option>
                    {plans.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} — ETB {Number(p.price).toLocaleString()}/{p.billingCycle === "yearly" ? "yr" : "mo"}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    name="subscriptionPlan"
                    defaultValue={hotel?.subscriptionPlan || "Standard"}
                    type="text"
                    placeholder="Standard"
                    className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                  />
                )}
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Business License Number
                </label>
                <input
                  name="businessLicenseNumber"
                  defaultValue={hotel?.businessLicenseNumber || ""}
                  type="text"
                  placeholder="BL-2026-004812"
                  className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Business License File (Image/PDF)
                </label>
                <div className="relative flex items-center gap-2 px-3 py-2 bg-background border border-dashed border-border rounded-md hover:border-foreground transition-colors cursor-pointer">
                  <Upload className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="text-xs text-muted-foreground truncate">
                    {licenseFileName || (hotel?.businessLicenseUrl ? "Replace license file" : "Upload license")}
                  </span>
                  <input
                    type="file"
                    name="businessLicenseFile"
                    accept="image/png,image/jpeg,image/webp,application/pdf"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      setLicenseFileName(f ? f.name : null);
                    }}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>
                {hotel?.businessLicenseUrl && (
                  <a
                    href={hotel.businessLicenseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-block text-[11px] text-primary hover:underline"
                  >
                    View current license
                  </a>
                )}
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-border">
            <h4 className="text-xs font-semibold text-foreground">Images</h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground block">
                  Logo
                </label>
                <div className="relative group w-24 h-24 bg-muted border border-dashed border-border rounded-lg flex flex-col items-center justify-center overflow-hidden hover:border-foreground transition-colors cursor-pointer">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Logo Preview" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                      <span className="text-[11px] text-muted-foreground mt-1">Upload</span>
                    </>
                  )}
                  <input
                    type="file"
                    name="logoFile"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e, setLogoPreview)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground block">
                  Banner
                </label>
                <div className="relative group w-full h-24 bg-muted border border-dashed border-border rounded-lg flex flex-col items-center justify-center overflow-hidden hover:border-foreground transition-colors cursor-pointer">
                  {bannerPreview ? (
                    <img src={bannerPreview} alt="Banner Preview" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <Upload className="w-4 h-4 text-muted-foreground group-hover:text-foreground" />
                      <span className="text-[11px] text-muted-foreground mt-1">Upload Banner</span>
                    </>
                  )}
                  <input
                    type="file"
                    name="bannerFile"
                    accept="image/*"
                    onChange={(e) => handleFileChange(e, setBannerPreview)}
                    className="absolute inset-0 opacity-0 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-border">
            <h4 className="text-xs font-semibold text-foreground">Tax, Access &amp; Contact</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Tax ID / TIN
                </label>
                <input
                  name="vatNumber"
                  defaultValue={hotel?.vatNumber || ""}
                  type="text"
                  placeholder="123456789"
                  className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  VAT Rate (0.15 = 15%)
                </label>
                <input
                  name="vatRate"
                  defaultValue={hotel?.settings?.vatRate ?? 0.15}
                  step="0.01"
                  type="number"
                  className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Service Charge (0.10 = 10%)
                </label>
                <input
                  name="serviceChargeRate"
                  defaultValue={hotel?.settings?.serviceChargeRate ?? 0.1}
                  step="0.01"
                  type="number"
                  className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Expires On
                </label>
                <input
                  name="subscriptionExpiresAt"
                  defaultValue={hotel?.subscriptionExpiresAt ? new Date(hotel.subscriptionExpiresAt).toISOString().split("T")[0] : ""}
                  type="date"
                  className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Location
                </label>
                <input
                  name="location"
                  defaultValue={hotel?.location || ""}
                  type="text"
                  placeholder="Addis Ababa"
                  className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-muted-foreground">
                  Phone
                </label>
                <input
                  name="phone"
                  defaultValue={hotel?.phone || ""}
                  type="text"
                  placeholder="+251..."
                  className="w-full px-3 py-2 bg-background border border-border rounded-md text-sm text-foreground focus:outline-none focus:border-foreground"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-md border border-border text-xs font-medium text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2 rounded-md bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-2 disabled:opacity-50 cursor-pointer"
          >
            {loading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {hotel ? "Save Changes" : "Create Hotel"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function OnboardHotelButton({ onSuccess }: { onSuccess?: () => void }) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-lg text-xs font-bold uppercase tracking-widest hover:opacity-90 transition-all"
      >
        <Plus className="w-4 h-4" />
        Add Hotel
      </button>
      <HotelModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        onSuccess={onSuccess}
      />
    </>
  );
}

export function HotelRowActions({ hotel, onMutate }: { hotel: Hotel; onMutate?: () => void }) {
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { addToast } = useToastStore();

  async function handleDelete() {
    setShowDeleteConfirm(true);
  }

  async function confirmDelete() {
    setLoading(true);
    try {
      await deleteHotel(hotel.id);
      addToast(`${hotel.name} removed`, "success");
      setShowDeleteConfirm(false);
      onMutate?.();
    } catch (err: any) {
      addToast(err.message || "Failed to delete hotel", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center gap-2">
      <ActionMenu
        actions={[
          { label: "Preview", icon: <Eye className="w-3.5 h-3.5" />, onClick: () => router.push(`/admin/hotels/${hotel.id}`) },
          { label: "Edit", icon: <Edit2 className="w-3.5 h-3.5" />, onClick: () => setIsEditOpen(true) },
          { label: "Delete", icon: <Trash2 className="w-3.5 h-3.5" />, onClick: handleDelete, danger: true },
        ]}
      />

      <HotelModal
        isOpen={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        hotel={hotel}
        onSuccess={onMutate}
      />

      <ConfirmModal
        isOpen={showDeleteConfirm}
        onClose={() => setShowDeleteConfirm(false)}
        onConfirm={confirmDelete}
        title="Decommission Hotel"
        message={`Are you sure you want to decommission ${hotel.name}? This will remove all data.`}
        confirmLabel="Decommission"
        variant="danger"
        isLoading={loading}
      />
    </div>
  );
}

export function HotelSettingsButton({ hotel }: { hotel: Hotel }) {
  const [isOpen, setIsOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="px-5 py-2.5 bg-primary text-primary-foreground rounded-xl text-xs font-semibold hover:opacity-90 transition-opacity flex items-center gap-2 cursor-pointer"
      >
        <Edit2 className="w-4 h-4" />
        Edit Hotel
      </button>
      <HotelModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        hotel={hotel}
        onSuccess={() => router.refresh()}
      />
    </>
  );
}
