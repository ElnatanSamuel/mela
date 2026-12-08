import { NextResponse } from "next/server";
import { getUserRole } from "@/lib/auth-utils";
import { uploadHotelAsset, UploadValidationError } from "@/lib/storage";

export async function POST(req: Request) {
  try {
    const roleInfo = await getUserRole();
    if (!roleInfo) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!roleInfo.hotelId && roleInfo.role !== "platform_admin") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File;
    const rawPath = (formData.get("path") as string) || "logos";

    const url = await uploadHotelAsset(file, rawPath);
    return NextResponse.json({ url });
  } catch (err) {
    if (err instanceof UploadValidationError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    console.error("Upload error:", err);
    return NextResponse.json({ error: err instanceof Error ? err.message : "Upload failed" }, { status: 500 });
  }
}
