import { NextResponse } from "next/server";

export async function GET() {
  const packageName = process.env.ANDROID_PACKAGE_NAME?.trim() || "xyz.grit.twa";
  const rawFingerprints = process.env.ANDROID_SHA256_FINGERPRINTS?.trim() || "";
  const fingerprints = rawFingerprints
    .split(",")
    .map((f) => f.trim())
    .filter(Boolean);

  if (fingerprints.length === 0) {
    return NextResponse.json(
      {
        error:
          "ANDROID_SHA256_FINGERPRINTS is not configured. Set it in your environment variables after generating your TWA keystore.",
      },
      { status: 404 }
    );
  }

  return NextResponse.json([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: packageName,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ]);
}
