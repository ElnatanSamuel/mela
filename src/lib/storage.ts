import crypto from "crypto";
import { supabaseAdmin } from "./supabase-admin";

const ALLOWED_PATHS = new Set(["logos", "banners", "menu", "receipts"]);
const ALLOWED_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};
const ALLOWED_LICENSE_TYPES: Record<string, string> = {
  ...ALLOWED_TYPES,
  "application/pdf": "pdf",
};
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_LICENSE_BYTES = 10 * 1024 * 1024;

export class UploadValidationError extends Error {}

async function ensureHotelAssetsBucket() {
  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  if (!buckets?.find((b) => b.name === "hotel-assets")) {
    await supabaseAdmin.storage.createBucket("hotel-assets", { public: true });
  }
}

export async function uploadHotelAsset(file: File, folder: string): Promise<string> {
  if (!ALLOWED_PATHS.has(folder)) {
    throw new UploadValidationError("Invalid upload path");
  }
  if (!file || file.size === 0) {
    throw new UploadValidationError("No file provided");
  }
  if (file.size > MAX_FILE_BYTES) {
    throw new UploadValidationError("File exceeds 5 MB limit");
  }
  const fileExt = ALLOWED_TYPES[file.type];
  if (!fileExt) {
    throw new UploadValidationError("Only PNG, JPEG, and WebP images are allowed");
  }

  await ensureHotelAssetsBucket();

  const filePath = `${folder}/${crypto.randomUUID()}.${fileExt}`;
  const { error } = await supabaseAdmin.storage.from("hotel-assets").upload(filePath, file);
  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const { data: { publicUrl } } = supabaseAdmin.storage.from("hotel-assets").getPublicUrl(filePath);
  return publicUrl;
}

export async function uploadBusinessLicense(file: File): Promise<string> {
  if (!file || file.size === 0) {
    throw new UploadValidationError("Business license file is required");
  }
  if (file.size > MAX_LICENSE_BYTES) {
    throw new UploadValidationError("Business license file exceeds 10 MB limit");
  }
  const fileExt = ALLOWED_LICENSE_TYPES[file.type];
  if (!fileExt) {
    throw new UploadValidationError("Business license must be PNG, JPEG, WebP, or PDF");
  }

  await ensureHotelAssetsBucket();

  const filePath = `licenses/${crypto.randomUUID()}.${fileExt}`;
  const { error } = await supabaseAdmin.storage.from("hotel-assets").upload(filePath, file);
  if (error) {
    throw new Error(`Upload failed: ${error.message}`);
  }

  const { data: { publicUrl } } = supabaseAdmin.storage.from("hotel-assets").getPublicUrl(filePath);
  return publicUrl;
}
