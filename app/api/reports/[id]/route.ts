import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";
import type { StationKey } from "@/lib/analysis";
import { requireCurrentUser } from "@/lib/apiAuth";
import { logServerError } from "@/lib/logging";
import { prisma } from "@/lib/prisma";
import { sanitizeRaceEvent, seriesForFormat } from "@/lib/raceEvent";
import { readRaceFormatFromSnapshot, toSavedReport } from "@/lib/reportPersistence";
import { guardBrowserMutation } from "@/lib/security";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function DELETE(request: NextRequest, context: RouteContext) {
  const guardResponse = await guardBrowserMutation(request, {
    key: "reports-delete",
    limit: 30,
    windowMs: 15 * 60 * 1000,
  });

  if (guardResponse) {
    return guardResponse;
  }

  const user = await requireCurrentUser(request);

  if (!user) {
    return NextResponse.json({ errors: ["Sign in required."] }, { status: 401 });
  }

  const { id } = await context.params;
  // Include userId in the delete condition so a valid report id from another
  // account cannot be deleted.
  const result = await prisma.raceReport.deleteMany({
    where: {
      id,
      userId: user.id,
    },
  });

  if (result.count === 0) {
    return NextResponse.json({ errors: ["Report not found."] }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

// Mark a saved report as an official race, or clear it with `raceEvent: null`.
// The event's series must match the report's format (custom can't be official).
export async function PATCH(request: NextRequest, context: RouteContext) {
  const guardResponse = await guardBrowserMutation(request, {
    key: "reports-update",
    limit: 30,
    windowMs: 15 * 60 * 1000,
  });

  if (guardResponse) {
    return guardResponse;
  }

  try {
    const user = await requireCurrentUser(request);

    if (!user) {
      return NextResponse.json({ errors: ["Sign in required."] }, { status: 401 });
    }

    const { id } = await context.params;
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

    if (!body || !("raceEvent" in body)) {
      return NextResponse.json({ errors: ["Send a raceEvent, or null to clear it."] }, { status: 400 });
    }

    const report = await prisma.raceReport.findFirst({ where: { id, userId: user.id } });

    if (!report) {
      return NextResponse.json({ errors: ["Report not found."] }, { status: 404 });
    }

    const raceFormat = readRaceFormatFromSnapshot(report.analysisSnapshot);
    const raceEvent = body.raceEvent === null ? null : sanitizeRaceEvent(body.raceEvent);

    if (raceEvent === undefined || (raceEvent && raceEvent.series !== seriesForFormat(raceFormat))) {
      return NextResponse.json(
        { errors: ["Add a valid event name and race date for this race format."] },
        { status: 400 },
      );
    }

    const updated = await prisma.raceReport.update({
      where: { id: report.id },
      data: { raceEvent: raceEvent ?? Prisma.DbNull },
    });

    return NextResponse.json({
      report: toSavedReport({
        id: updated.id,
        createdAt: updated.createdAt,
        goal: updated.goal,
        targetTime: updated.targetTime,
        athleteLevel: updated.athleteLevel,
        runSplits: updated.runSplits,
        stationSplits: updated.stationSplits as Record<StationKey, string>,
        trainingContext: updated.trainingContext,
        raceEvent: updated.raceEvent,
        officialFinishTime: updated.officialFinishTime,
        finishSeconds: updated.finishSeconds,
        predictedTargetSeconds: updated.predictedTargetSeconds,
        topLeakLabel: updated.topLeakLabel,
        analysisSnapshot: updated.analysisSnapshot,
      }),
    });
  } catch (error) {
    logServerError("Report update failed", error);

    return NextResponse.json({ errors: ["The race could not be updated."] }, { status: 500 });
  }
}
