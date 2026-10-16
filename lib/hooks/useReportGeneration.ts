"use client";

import { useState } from "react";
import {
  Analysis,
  Level,
  Station,
  StationKey,
  buildAnalysis,
} from "@/lib/analysis";
import { RaceFormat } from "@/lib/raceFormats";
import { AuthUser, saveRemoteReport } from "@/lib/apiClient";
import { SavedReport, saveReports } from "@/lib/reportStorage";
import { groupKeyForReport, isNewPersonalBest } from "@/lib/progress";
import { TrainingContext, hasTrainingContext } from "@/lib/trainingContext";
import type { RaceEvent } from "@/lib/raceEvent";
import { buildPatchCollection, patchForReport, type Patch } from "@/lib/patches";
import { buildTainProgress, chaptersSealedBy, type Chapter } from "@/lib/tain";
import { trackEvent } from "@/lib/analytics";
import type { ToastMessage } from "@/components/Toast";

export type GenerateReportInput = {
  goal: string;
  targetTime: string;
  level: Level;
  runs: string[];
  stationSplits: Record<StationKey, string>;
  stationDefinitions: Station[];
  raceFormat: RaceFormat;
  officialFinishTime: string;
  trainingContext: TrainingContext;
  // Live sessions don't ask, so they never stitch a patch.
  raceEvent?: RaceEvent | null;
};

export type UseReportGenerationOptions = {
  user: AuthUser | null;
  savedReports: SavedReport[];
  setSavedReports: (reports: SavedReport[]) => void;
  setToast: (toast: ToastMessage) => void;
  fullReportUnlocked: boolean;
  // Called once the report has been generated and saved successfully —
  // for page-specific side effects (e.g. switching tabs). Not called on
  // the remote-save-failure path (the report still shows, but nothing
  // page-specific about "success" happened).
  onSaved?: (report: SavedReport) => void;
  // Called after the async work finishes, on BOTH the success and the
  // remote-save-failure path — for page-specific cleanup that should
  // happen regardless of outcome (e.g. clearing validation-error state,
  // scrolling to where the report now renders).
  onSettled?: () => void;
};

export function useReportGeneration({
  user,
  savedReports,
  setSavedReports,
  setToast,
  fullReportUnlocked,
  onSaved,
  onSettled,
}: UseReportGenerationOptions) {
  const [generatingReport, setGeneratingReport] = useState(false);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [showResultsReveal, setShowResultsReveal] = useState(false);
  const [revealIsPb, setRevealIsPb] = useState(false);
  // The patch this report stitched, when it was an official race.
  const [revealPatch, setRevealPatch] = useState<Patch | null>(null);
  // Táin chapters this report sealed, for the "chapter sealed" moment.
  const [revealChapters, setRevealChapters] = useState<Chapter[]>([]);

  async function generateAndSaveReport(input: GenerateReportInput) {
    const {
      goal,
      targetTime,
      level,
      runs,
      stationSplits,
      stationDefinitions,
      raceFormat,
      officialFinishTime,
      trainingContext,
      raceEvent,
    } = input;

    setGeneratingReport(true);
    // Hold the generation overlay long enough to read as intentional, even
    // though the math is synchronous and any remote save is usually fast.
    const minimumHold = new Promise<void>((resolve) =>
      window.setTimeout(resolve, 1700),
    );

    const generatedAnalysis = buildAnalysis(
      goal,
      targetTime,
      level,
      runs,
      stationSplits,
      stationDefinitions,
      raceFormat,
      officialFinishTime,
      raceEvent?.division ?? "open",
    );
    const savedReport: SavedReport = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      raceFormat,
      goal,
      targetTime,
      officialFinishTime: officialFinishTime || undefined,
      level,
      runs,
      stationDefinitions:
        raceFormat === "custom" ? stationDefinitions : undefined,
      stationSplits,
      trainingContext: hasTrainingContext(trainingContext)
        ? trainingContext
        : undefined,
      raceEvent: raceEvent ?? undefined,
      finishSeconds: generatedAnalysis.finishSeconds,
      predictedTargetSeconds: generatedAnalysis.predictedTargetSeconds,
      topLeakLabel: generatedAnalysis.topLeaks[0]?.label ?? "",
    };
    let nextReports = [savedReport, ...savedReports].slice(0, 12);

    if (user) {
      try {
        const remoteReport = await saveRemoteReport({
          goal,
          targetTime,
          level,
          raceFormat,
          runs,
          stationDefinitions:
            raceFormat === "custom" ? stationDefinitions : undefined,
          stationSplits,
          trainingContext: hasTrainingContext(trainingContext)
            ? trainingContext
            : undefined,
          raceEvent: raceEvent ?? undefined,
          officialFinishTime: officialFinishTime || undefined,
        });

        nextReports = [remoteReport, ...savedReports];
      } catch (error) {
        await minimumHold;
        setGeneratingReport(false);
        setAnalysis(generatedAnalysis);
        setToast({
          id: Date.now(),
          title: "Report generated",
          message:
            error instanceof Error
              ? `${error.message} The report is visible below but was not saved.`
              : "The report is visible below but was not saved to your account.",
          tone: "error",
        });
        onSettled?.();
        return;
      }
    } else {
      saveReports(nextReports);
    }

    await minimumHold;
    setGeneratingReport(false);
    setAnalysis(generatedAnalysis);
    setRevealIsPb(
      isNewPersonalBest(
        savedReports,
        generatedAnalysis.finishSeconds,
        groupKeyForReport(savedReport),
      ),
    );
    setRevealPatch(
      patchForReport(buildPatchCollection(nextReports), nextReports[0].id),
    );
    setRevealChapters(chaptersSealedBy(buildTainProgress(nextReports), nextReports[0].id));
    setShowResultsReveal(true);
    setSavedReports(nextReports);
    trackEvent("report_generated", {
      race_format: raceFormat,
      signed_in: Boolean(user),
      premium: fullReportUnlocked,
      saved_remote: Boolean(user),
      run_count: runs.length,
      station_count: stationDefinitions.length,
    });
    onSaved?.(nextReports[0]);
    onSettled?.();
  }

  return {
    generatingReport,
    analysis,
    setAnalysis,
    showResultsReveal,
    setShowResultsReveal,
    revealIsPb,
    revealPatch,
    revealChapters,
    generateAndSaveReport,
  };
}
