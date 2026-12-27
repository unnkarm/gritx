import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { biomarkerCreateSchema } from "@/lib/validation/schemas";
import { createBiomarker, listBiomarkers } from "@/lib/services/vault";

export async function GET() {
  return withAuth(async (user) => {
    const biomarkers = await listBiomarkers(user.id);
    return jsonOk({ biomarkers });
  });
}

export async function POST(req: NextRequest) {
  return withAuth(async (user) => {
    const body = await req.json();
    const parsed = biomarkerCreateSchema.parse(body);
    const record = await createBiomarker(user.id, parsed);
    return jsonOk({ biomarker: record }, 201);
  });
}
