import { NextRequest } from "next/server";
import { withAuth, jsonOk } from "@/lib/utils/api";
import { getOverviewSnapshot } from "@/lib/services/overview";

export async function GET(req: NextRequest) {
  return withAuth(async (user) => {
    const date = req.nextUrl.searchParams.get("date") ?? undefined;
    const data = await getOverviewSnapshot(user.id, date);
    return jsonOk(data);
  });
}
