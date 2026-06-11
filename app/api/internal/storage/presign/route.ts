// frontend/app/api/internal/storage/presign/route.ts
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const FASTAPI_BASE_URL = process.env.FASTAPI_BASE_URL ?? "http://localhost:8000";
const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET ?? "";

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { projectId, bucket, filename, contentType, expiresIn = 3600 } = await req.json();

  if (!projectId || !bucket || !filename) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  try {
    const res = await fetch(
      `${FASTAPI_BASE_URL}/internal/storage/${projectId}/${bucket}/presign-upload`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-internal-secret": INTERNAL_SECRET,
        },
        body: JSON.stringify({
          filename,
          content_type: contentType || "application/octet-stream",
          expires_in: expiresIn,
        }),
      }
    );

    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      return NextResponse.json(
        { error: body?.detail ?? "Failed to get upload URL" },
        { status: res.status }
      );
    }

    const data = await res.json();
    const result = data.data ?? data;
    return NextResponse.json({
      uploadUrl: result.upload_url,
      fileUrl: result.file_url,
      key: result.key,
    });
  } catch (err) {
    console.error("[storage presign upload]", err);
    return NextResponse.json({ error: "Storage service unavailable" }, { status: 503 });
  }
}