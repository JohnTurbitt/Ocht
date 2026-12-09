import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/apiAuth";
import { logServerError } from "@/lib/logging";
import { validateRaceListingInput } from "@/lib/raceListingInput";
import { createRaceListing, listRaceListings } from "@/lib/raceListings";
import { guardBrowserMutation } from "@/lib/security";

// Admin gating runs first so non-admins get the same bare 404 as the other
// /api/admin routes.

export async function GET(request: NextRequest) {
  const admin = await requireAdmin(request);

  if (!admin) {
    return NextResponse.json({}, { status: 404 });
  }

  try {
    return NextResponse.json(
      { listings: await listRaceListings() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logServerError("Admin race list failed", error);
    return NextResponse.json({ errors: ["Races could not be loaded."] }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const admin = await requireAdmin(request);

  if (!admin) {
    return NextResponse.json({}, { status: 404 });
  }

  const guardResponse = await guardBrowserMutation(request, {
    key: "admin-races-create",
    limit: 40,
    windowMs: 15 * 60 * 1000,
  });

  if (guardResponse) {
    return guardResponse;
  }

  const validation = validateRaceListingInput(await request.json().catch(() => null));

  if (!validation.value) {
    return NextResponse.json({ errors: validation.errors }, { status: 400 });
  }

  try {
    const listing = await createRaceListing(validation.value);
    return NextResponse.json({ listing }, { status: 201 });
  } catch (error) {
    logServerError("Admin race create failed", error);
    return NextResponse.json({ errors: ["The race could not be saved."] }, { status: 500 });
  }
}
