import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/apiAuth";
import { logServerError } from "@/lib/logging";
import { deleteRaceListing } from "@/lib/raceListings";
import { guardBrowserMutation } from "@/lib/security";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function DELETE(request: NextRequest, context: RouteContext) {
  const admin = await requireAdmin(request);

  if (!admin) {
    return NextResponse.json({}, { status: 404 });
  }

  const guardResponse = await guardBrowserMutation(request, {
    key: "admin-races-delete",
    limit: 40,
    windowMs: 15 * 60 * 1000,
  });

  if (guardResponse) {
    return guardResponse;
  }

  try {
    const { id } = await context.params;

    if (!(await deleteRaceListing(id))) {
      return NextResponse.json({ errors: ["Race not found."] }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    logServerError("Admin race delete failed", error);
    return NextResponse.json({ errors: ["The race could not be removed."] }, { status: 500 });
  }
}
