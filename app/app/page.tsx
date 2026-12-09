"use client";

import dynamic from "next/dynamic";
import { FormEvent, ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { AppLaunchSplash } from "@/components/AppLaunchSplash";
import { SiteHeader } from "@/components/SiteHeader";
import { AthleteArchetypeCard } from "@/components/AthleteArchetypeCard";
import { AuthPanel, type AuthRequest } from "@/components/AuthPanel";
import { DemoModal } from "@/components/DemoModal";
import { DevModeBadge } from "@/components/DevModeBadge";
import { Hero } from "@/components/Hero";
import { ResumeStrip } from "@/components/ResumeStrip";
import { OchtShield } from "@/components/OchtShield";
import { ArchetypeAchievements } from "@/components/ArchetypeAchievements";
import { CompareRaces } from "@/components/CompareRaces";
import { RecordBadge } from "@/components/RecordBadge";
import { RecordsBoard } from "@/components/RecordsBoard";
import {
  persistShowHints,
  readShowHints,
} from "@/lib/preferences";
import { OnboardingChecklist } from "@/components/OnboardingChecklist";
import { ReportGenerationOverlay } from "@/components/ReportGenerationOverlay";
import { ResultsReveal } from "@/components/ResultsReveal";
import { PatchPanel } from "@/components/PatchPanel";
import { buildPatchCollection, patchForReport } from "@/lib/patches";
import { buildTainProgress, chaptersSealedBy } from "@/lib/tain";
import { DEFAULT_PATCH, readAvatarPatch, resolvePatch, type PatchConfig } from "@/lib/avatarPatch";
import { TainMap } from "@/components/TainMap";
import { TainLockedPreview } from "@/components/TainLockedPreview";
import {
  RaceEvent,
  RaceEventDraft,
  draftFromRaceEvent,
  seriesForFormat,
  emptyRaceEventDraft,
  raceEventFromDraft,
} from "@/lib/raceEvent";
import { RaceLogbook } from "@/components/RaceLogbook";
import { ReportPanel } from "@/components/ReportPanel";
import { SplitForm } from "@/components/SplitForm";
import { Toast, ToastMessage } from "@/components/Toast";
import { CheckoutReturnDialog, type CheckoutReturnPhase } from "@/components/CheckoutReturnDialog";
import { UpcomingEventsMenu } from "@/components/UpcomingEventsMenu";
import {
  Level,
  Station,
  StationKey,
  buildAnalysis,
  formatTime,
  parseTime,
  tierFor,
} from "@/lib/analysis";
import { calculateRaceReadiness } from "@/lib/readiness";
import {
  SavedReport,
  loadSavedReports,
  saveReports,
} from "@/lib/reportStorage";
import {
  ReportPreset,
  cloneReportPreset,
  defaultCustomReportPreset,
  defaultReportPreset,
  sampleReportPreset,
  tryka500Preset,
  tryka800Preset,
} from "@/lib/reportPresets";
import {
  RaceFormat,
  createCustomStation,
  getRaceFormatStations,
} from "@/lib/raceFormats";
import {
  CustomTemplate,
  loadCustomTemplates,
  saveCustomTemplates,
} from "@/lib/customTemplates";
import {
  AuthFormInput,
  AuthUser,
  deleteRemoteReport,
  getCurrentUser,
  loadRemoteReports,
  logIn,
  resendEmailVerification,
  signUp,
  startCheckout,
  syncBillingStatus,
  updateRemoteRaceEvent,
} from "@/lib/apiClient";
import { OfficialRaceCard } from "@/components/OfficialRaceCard";
import { patchTitle } from "@/components/PatchPanel";
import { trackEvent } from "@/lib/analytics";
import {
  TrainingContext,
  emptyTrainingContext,
  hasTrainingContext,
} from "@/lib/trainingContext";
import { validateReportInput } from "@/lib/validation";
import type { DistanceUnit } from "@/lib/units";
import { useReportGeneration } from "@/lib/hooks/useReportGeneration";
import { useDialogFocus } from "@/lib/hooks/useDialogFocus";
import { analysisForReport } from "@/lib/progress";
import { hasPremium } from "@/lib/premium";

// The progress charts only matter on the Progress tab, so they load on demand.
const ProgressDashboard = dynamic(
  () => import("@/components/ProgressDashboard").then((mod) => mod.ProgressDashboard),
  { loading: () => <div className="chart-placeholder" aria-hidden="true" /> },
);
const StationTrends = dynamic(
  () => import("@/components/ProgressDashboard").then((mod) => mod.StationTrends),
);

type ActiveTab = "new" | "history" | "compare" | "records";
type RecordsFormatTab = "hyrox" | "tryka" | "custom";

const billingRefreshAttempts = 6;
const billingRefreshDelayMs = 1600;
const onboardingDismissedKey = "ocht.onboardingDismissed";
const beginnerGuideDismissedKey = "ocht.beginnerGuideDismissed";
const UNDO_DELETE_MS = 5000;

type PendingDelete = {
  // One delete, or a batch (e.g. removing duplicate saves), undone together.
  items: { report: SavedReport; index: number }[];
  remote: boolean;
  timer: number;
};
const hasGeneratedReportKey = "ocht.hasGeneratedReport";

function buildUserDefaultPreset(user: AuthUser | null): ReportPreset {
  return {
    ...defaultReportPreset,
    level: user?.defaultLevel ?? defaultReportPreset.level,
    targetTime: user?.defaultTargetTime ?? defaultReportPreset.targetTime,
  };
}

function buildEmptyPresetForCurrentFormat({
  raceFormat,
  level,
  runCount,
  stationDefinitions,
}: {
  raceFormat: RaceFormat;
  level: Level;
  runCount: number;
  stationDefinitions: Station[];
}): ReportPreset {
  return {
    raceFormat,
    goal: "",
    targetTime: "",
    level,
    runs: Array.from({ length: runCount }, () => ""),
    stationDefinitions:
      raceFormat === "custom"
        ? stationDefinitions.map((station) => ({ ...station }))
        : undefined,
    stationSplits: stationDefinitions.reduce(
      (splits, station) => ({
        ...splits,
        [station.key]: "",
      }),
      {} as Record<StationKey, string>,
    ),
  };
}

const initialEmptyReportPreset = buildEmptyPresetForCurrentFormat({
  raceFormat: defaultReportPreset.raceFormat,
  level: defaultReportPreset.level,
  runCount: defaultReportPreset.runs.length,
  stationDefinitions: getRaceFormatStations(defaultReportPreset.raceFormat),
});

export default function Home() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("new");
  const [recordsFormatTab, setRecordsFormatTab] =
    useState<RecordsFormatTab>("hyrox");
  const [selectedPbReport, setSelectedPbReport] = useState<SavedReport | null>(
    null,
  );
  const [raceFormat, setRaceFormat] = useState<RaceFormat>(
    initialEmptyReportPreset.raceFormat,
  );
  const [customStations, setCustomStations] = useState<Station[]>(
    defaultCustomReportPreset.stationDefinitions ?? [],
  );
  const [customTemplates, setCustomTemplates] = useState<CustomTemplate[]>([]);
  const [goal, setGoal] = useState(initialEmptyReportPreset.goal);
  const [targetTime, setTargetTime] = useState(initialEmptyReportPreset.targetTime);
  const [officialFinishTime, setOfficialFinishTime] = useState("");
  const [officialRace, setOfficialRace] = useState<RaceEventDraft>(emptyRaceEventDraft);
  // The saved report on screen, so the share studio can find its patch.
  const [currentReportId, setCurrentReportId] = useState<string | null>(null);
  const [recordsView, setRecordsView] = useState<"bests" | "patches" | "tain">("bests");
  // Reports the athlete said "Not this time" to, for this visit only.
  const [officialPromptDismissed, setOfficialPromptDismissed] = useState<string[]>([]);
  const [level, setLevel] = useState<Level>(initialEmptyReportPreset.level);
  const [runs, setRuns] = useState(initialEmptyReportPreset.runs);
  const [stationSplits, setStationSplits] = useState(
    initialEmptyReportPreset.stationSplits,
  );
  const [trainingContext, setTrainingContext] =
    useState<TrainingContext>(emptyTrainingContext);
  const [stravaConnected, setStravaConnected] = useState(false);
  const [distanceUnit, setDistanceUnit] = useState<DistanceUnit>("km");
  const [showHints, setShowHints] = useState(true);
  const [hasGeneratedReportEver, setHasGeneratedReportEver] = useState(false);
  const [avatarPatch, setAvatarPatch] = useState<PatchConfig>(DEFAULT_PATCH);
  const [authRequest, setAuthRequest] = useState<AuthRequest | null>(null);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scrollTopBottom, setScrollTopBottom] = useState(22);
  const [savedReports, setSavedReports] = useState<SavedReport[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [reportsLoading, setReportsLoading] = useState(false);
  const [billingLoading, setBillingLoading] = useState(false);
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);
  const [demoOpen, setDemoOpen] = useState(false);
  const [beginnerGuideDismissed, setBeginnerGuideDismissed] = useState(false);
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [toast, setToast] = useState<ToastMessage | null>(null);
  // Coming back from Stripe: shown until the athlete moves on, not a toast.
  const [customUpsellOpen, setCustomUpsellOpen] = useState(false);
  const [checkoutReturn, setCheckoutReturn] = useState<{
    phase: CheckoutReturnPhase;
    returnTo: string | null;
  } | null>(null);
  const [showSplash, setShowSplash] = useState(true);
  const openLatestOnLoadRef = useRef(false);
  const pendingDeleteRef = useRef<PendingDelete | null>(null);
  const [viewingSavedReport, setViewingSavedReport] = useState(false);
  // Races the logbook's "Compare with previous race" asks Compare to open with.
  const [compareSeed, setCompareSeed] = useState({ a: "", b: "" });
  const reportRef = useRef<HTMLDivElement>(null);
  const activeStationDefinitions =
    raceFormat === "custom"
      ? customStations
      : getRaceFormatStations(raceFormat);

  const fullReportUnlocked = hasPremium(user);

  const {
    generatingReport,
    analysis,
    setAnalysis,
    showResultsReveal,
    setShowResultsReveal,
    revealIsPb,
    revealPatch,
    revealChapters,
    generateAndSaveReport,
  } = useReportGeneration({
    user,
    savedReports,
    setSavedReports,
    setToast,
    fullReportUnlocked,
    onSaved: (report) => {
      setCurrentReportId(report.id);
      setViewingSavedReport(false);
      setActiveTab("new");
      if (!beginnerGuideDismissed) {
        dismissBeginnerGuide("beginner_guide_completed_by_report");
      }
      if (!hasGeneratedReportEver) {
        window.localStorage.setItem(hasGeneratedReportKey, "true");
        setHasGeneratedReportEver(true);
      }
    },
    onSettled: () => {
      setValidationErrors([]);
      setFieldErrors({});
      window.requestAnimationFrame(() => {
        reportRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    },
  });

  const preview = useMemo(
    () =>
      buildAnalysis(
        goal,
        targetTime,
        level,
        runs,
        stationSplits,
        activeStationDefinitions,
        raceFormat,
        officialFinishTime,
        officialRace.enabled ? officialRace.division : "open",
      ),
    [
      activeStationDefinitions,
      goal,
      targetTime,
      officialFinishTime,
      officialRace.enabled,
      officialRace.division,
      level,
      raceFormat,
      runs,
      stationSplits,
    ],
  );

  const patchCollection = useMemo(() => buildPatchCollection(savedReports), [savedReports]);
  const tainProgress = useMemo(() => buildTainProgress(savedReports), [savedReports]);
  // The stitched patch avatar: race-count letters follow the races logged, and
  // gold thread only shows for Premium.
  const avatar = useMemo(
    () =>
      resolvePatch(avatarPatch, {
        name: user?.name || user?.email || "",
        raceCount: savedReports.length,
        premium: hasPremium(user),
      }),
    [avatarPatch, user, savedReports.length],
  )
  // The latest chapter the report on screen sealed, for its share poster.
  const currentSealedChapter = chaptersSealedBy(tainProgress, currentReportId).at(-1) ?? null;

  // "HYROX Glasgow, 1:27:52" for the race behind a patch or chapter.
  function describeRace(reportId: string) {
    const report = savedReports.find((item) => item.id === reportId);
    if (!report) return null;
    const finish = formatTime(parseTime(report.officialFinishTime) || report.finishSeconds);
    return report.raceEvent
      ? `${report.raceEvent.series} ${report.raceEvent.name}, ${finish}`
      : `Training race, ${finish}`;
  }
  const currentReport = savedReports.find((report) => report.id === currentReportId) ?? null;
  const canMarkOfficial = Boolean(
    currentReport &&
      !currentReport.raceEvent &&
      seriesForFormat(currentReport.raceFormat ?? "hyrox") &&
      !officialPromptDismissed.includes(currentReport.id),
  );

  function openPatchPanel() {
    setShowResultsReveal(false);
    setRecordsView("patches");
    selectTab("records");
  }

  // Marks the report on screen as an official race after it was saved.
  async function markCurrentReportOfficial(raceEvent: RaceEvent) {
    if (!currentReport) return;

    const updated = user
      ? await updateRemoteRaceEvent(currentReport.id, raceEvent)
      : { ...currentReport, raceEvent };
    const nextReports = savedReports.map((report) =>
      report.id === currentReport.id
        ? { ...report, raceEvent: updated.raceEvent ?? raceEvent }
        : report,
    );

    if (!user) saveReports(nextReports);
    setSavedReports(nextReports);
    setOfficialRace(draftFromRaceEvent(raceEvent));

    const patch = patchForReport(buildPatchCollection(nextReports), currentReport.id);
    setToast({
      id: Date.now(),
      title: "Patch stitched",
      message: patch
        ? `${patchTitle(patch)} is patch ${patch.number} on your panel.`
        : "This race is now marked as official.",
      tone: "success",
      action: { label: "See your panel", onAction: openPatchPanel },
    });
  }

  const latestScore = useMemo(() => {
    if (savedReports.length === 0) return undefined;
    const r = savedReports[0];
    try {
      const a = analysisForReport(r);
      return calculateRaceReadiness(a).overall;
    } catch {
      return undefined;
    }
  }, [savedReports]);

  function updateRun(index: number, value: string) {
    setRuns((current) =>
      current.map((split, splitIndex) => (splitIndex === index ? value : split)),
    );
    clearFieldError(`run-${index}`);
  }

  function addRunSplit() {
    setRuns((current) => [...current, ""]);
  }

  function removeRunSplit(index: number) {
    setRuns((current) =>
      current.length > 1
        ? current.filter((_, splitIndex) => splitIndex !== index)
        : current,
    );
  }

  function updateStation(key: StationKey, value: string) {
    setStationSplits((current) => ({
      ...current,
      [key]: value,
    }));
    clearFieldError(`station-${key}`);
  }

  function replaceCustomStations(nextStations: Station[]) {
    setCustomStations(nextStations);
    setStationSplits((current) =>
      nextStations.reduce(
        (splits, station) => ({
          ...splits,
          [station.key]: current[station.key] ?? "",
        }),
        {} as Record<StationKey, string>,
      ),
    );
  }

  function updateCustomStationLabel(key: StationKey, label: string) {
    replaceCustomStations(
      customStations.map((station) =>
        station.key === key
          ? { ...station, label }
          : station,
      ),
    );
  }

  function addCustomStation() {
    const nextIndex = customStations.length + 1;
    const key = `station-${Date.now()}`;

    replaceCustomStations([
      ...customStations,
      createCustomStation(key, `Station ${nextIndex}`),
    ]);
  }

  function removeCustomStation(key: StationKey) {
    if (customStations.length <= 1) {
      return;
    }

    replaceCustomStations(customStations.filter((station) => station.key !== key));
  }

  function updateTargetTime(value: string) {
    setTargetTime(value);
    clearFieldError("targetTime");
  }

  function updateTrainingContext(field: keyof TrainingContext, value: string) {
    setTrainingContext((current) => ({
      ...current,
      [field]: value,
    }));
  }

  function clearFieldError(fieldKey: string) {
    setFieldErrors((current) => {
      if (!current[fieldKey]) {
        return current;
      }

      const nextErrors = { ...current };
      delete nextErrors[fieldKey];
      return nextErrors;
    });
  }

  function applyReportPreset(preset: ReportPreset) {
    const nextPreset = cloneReportPreset(preset);

    setRaceFormat(nextPreset.raceFormat);
    setCustomStations(
      nextPreset.stationDefinitions ??
        (nextPreset.raceFormat === "custom"
          ? defaultCustomReportPreset.stationDefinitions ?? []
          : customStations),
    );
    setGoal(nextPreset.goal);
    setTargetTime(nextPreset.targetTime);
    setOfficialFinishTime("");
    setOfficialRace(emptyRaceEventDraft);
    setCurrentReportId(null);
    setLevel(nextPreset.level);
    setRuns(nextPreset.runs);
    setStationSplits(nextPreset.stationSplits);
    setAnalysis(null);
    setViewingSavedReport(false);
    setValidationErrors([]);
    setFieldErrors({});
    setActiveTab("new");
  }

  function applyRaceFormat(nextRaceFormat: RaceFormat) {
    const formatPresetByFormat: Record<RaceFormat, ReportPreset> = {
      hyrox: buildUserDefaultPreset(user),
      tryka800: tryka800Preset,
      tryka500: tryka500Preset,
      custom: defaultCustomReportPreset,
    };

    applyReportPreset(formatPresetByFormat[nextRaceFormat]);
    trackEvent("race_format_selected", {
      race_format: nextRaceFormat,
      signed_in: Boolean(user),
      premium: fullReportUnlocked,
    });
  }

  function activateCustomFormat() {
    if (!fullReportUnlocked) {
      trackEvent("premium_gate_clicked", {
        feature: "custom_format",
        signed_in: Boolean(user),
      });
      setCustomUpsellOpen(true);
      return;
    }

    applyRaceFormat("custom");
  }

  function saveCurrentCustomTemplate() {
    if (raceFormat !== "custom") {
      return;
    }

    const template: CustomTemplate = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      name: goal || "Custom race template",
      raceFormat: "custom",
      goal,
      targetTime,
      level,
      runs,
      stationDefinitions: customStations,
      stationSplits,
    };
    const nextTemplates = [template, ...customTemplates].slice(0, 12);

    setCustomTemplates(nextTemplates);
    saveCustomTemplates(nextTemplates);
    trackEvent("custom_template_saved", {
      station_count: customStations.length,
      run_count: runs.length,
    });
  }

  function deleteCustomTemplate(templateId: string) {
    const nextTemplates = customTemplates.filter(
      (template) => template.id !== templateId,
    );

    setCustomTemplates(nextTemplates);
    saveCustomTemplates(nextTemplates);
    trackEvent("custom_template_deleted");
  }

  async function refreshRemoteReports() {
    setReportsLoading(true);

    try {
      setSavedReports(await loadRemoteReports());
    } finally {
      setReportsLoading(false);
    }
  }

  async function pollAccountStatus(expectedPaidAccess?: boolean): Promise<boolean> {
    setBillingLoading(true);

    for (let attempt = 0; attempt < billingRefreshAttempts; attempt += 1) {
      try {
        const syncedUser = await syncBillingStatus().catch(() => null);

        if (syncedUser) {
          setUser(syncedUser);

          if (
            expectedPaidAccess === undefined ||
            hasPremium(syncedUser) === expectedPaidAccess
          ) {
            return true;
          }
        }

        const currentUser = await getCurrentUser();

        setUser(currentUser);

        if (
          expectedPaidAccess === undefined ||
          hasPremium(currentUser) === expectedPaidAccess
        ) {
          return true;
        }
      } catch {
        break;
      }

      await new Promise((resolve) =>
        window.setTimeout(resolve, billingRefreshDelayMs),
      );
    }

    return false;
  }

  // Failures throw back to the auth dialog, which shows them beside the form;
  // success plays the dialog's welcome orbit instead of a toast.
  async function handleLogin(input: AuthFormInput) {
    const authenticatedUser = await logIn(input);

    setUser(authenticatedUser);
    setLevel(authenticatedUser.defaultLevel);
    trackEvent("login_completed", {
      premium: hasPremium(authenticatedUser),
    });
    await refreshReportsAfterAuth();
  }

  async function handleSignup(input: AuthFormInput) {
    const authenticatedUser = await signUp(input);

    setUser(authenticatedUser);
    setLevel(authenticatedUser.defaultLevel);
    trackEvent("signup_completed");
    await refreshReportsAfterAuth();
  }

  // Signed in either way; a reports hiccup shouldn't read as a failed login.
  async function refreshReportsAfterAuth() {
    try {
      await refreshRemoteReports();
    } catch {
      setToast({
        id: Date.now(),
        title: "Reports not loaded",
        message: "You're signed in, but your saved reports didn't load. Refresh to try again.",
        tone: "error",
      });
    }
  }

  function handleStartCheckout() {
    return startCheckoutFlow(Boolean(user));
  }

  // `signedIn` comes from the caller: right after joining, `user` in this
  // closure is still the signed-out value.
  async function startCheckoutFlow(signedIn: boolean) {
    if (!signedIn) {
      setToast({
        id: Date.now(),
        title: "Sign in required",
        message: "Create an account or sign in before unlocking the full report.",
        tone: "error",
      });
      return;
    }

    setBillingLoading(true);
    trackEvent("checkout_started", {
      source: "report_paywall",
    });

    try {
      window.location.href = await startCheckout();
    } catch (error) {
      setToast({
        id: Date.now(),
        title: "Checkout not started",
        message:
          error instanceof Error
            ? error.message
            : "Ocht could not open checkout.",
        tone: "error",
      });
      setBillingLoading(false);
      trackEvent("checkout_start_failed");
    }
  }

  async function handleResendVerification() {
    trackEvent("email_verification_resend_started");

    try {
      await resendEmailVerification();
      setToast({
        id: Date.now(),
        title: "Verification email sent",
        message: "Check your inbox for the Ocht verification link.",
        tone: "success",
      });
      trackEvent("email_verification_resend_completed");
    } catch (error) {
      setToast({
        id: Date.now(),
        title: "Verification not sent",
        message:
          error instanceof Error
            ? error.message
            : "Ocht could not send the verification email.",
        tone: "error",
      });
      trackEvent("email_verification_resend_failed");
    }
  }

  function selectTab(tab: ActiveTab) {
    const doc = document as Document & {
      startViewTransition?: (callback: () => void) => { ready: Promise<void> };
    };

    // Switching to a shorter tab (e.g. from a deep-scrolled report down to
    // Compare) collapses the page height immediately, which clamps scrollY
    // to some arbitrary mid-content value before a `smooth` scroll even
    // starts - the animation then has to slowly catch up from there,
    // visibly landing partway down the new tab instead of at its top. An
    // instant scroll timed to the view transition's `ready` step (once the
    // new DOM/layout is settled but before it's painted) avoids that race
    // entirely; the transition's own cross-fade supplies the smoothness.
    function scrollToWorkspaceTop() {
      document.querySelector<HTMLElement>(".workspace")?.scrollIntoView({
        block: "start",
      });
    }

    if (doc.startViewTransition) {
      const transition = doc.startViewTransition(() => setActiveTab(tab));
      transition.ready.then(scrollToWorkspaceTop, scrollToWorkspaceTop);
    } else {
      setActiveTab(tab);
      window.requestAnimationFrame(scrollToWorkspaceTop);
    }
  }

  function handleCreateOnboardingReport() {
    setActiveTab("new");
    trackEvent("onboarding_create_report_clicked", {
      signed_in: Boolean(user),
    });
    window.requestAnimationFrame(() => {
      document.querySelector<HTMLElement>(".split-form")?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  function dismissOnboarding() {
    setOnboardingDismissed(true);
    window.localStorage.setItem(onboardingDismissedKey, "true");
    trackEvent("onboarding_dismissed");
  }

  function dismissBeginnerGuide(eventName = "beginner_guide_dismissed") {
    setBeginnerGuideDismissed(true);
    setDemoOpen(false);
    window.localStorage.setItem(beginnerGuideDismissedKey, "true");
    trackEvent(eventName);
  }

  function loadSampleFromDemo() {
    dismissBeginnerGuide("beginner_demo_sample_loaded");
    applyReportPreset(sampleReportPreset);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = validateReportInput({
      targetTime,
      runs,
      stationSplits,
      stationDefinitions: activeStationDefinitions,
      raceFormat,
    });

    const official = raceEventFromDraft(
      officialRace,
      raceFormat,
      new Date().toISOString().slice(0, 10),
    );

    if (official.error) {
      setFieldErrors({ ...validation.fieldErrors, officialRace: official.error });
      setValidationErrors([...validation.errors, official.error]);
      setToast({
        id: Date.now(),
        title: "Report not generated",
        message: official.error,
        tone: "error",
      });
      return;
    }

    if (!validation.valid) {
      setValidationErrors(validation.errors);
      setFieldErrors(validation.fieldErrors);
      setToast({
        id: Date.now(),
        title: "Report not generated",
        message:
          validation.errors.length === 1
            ? validation.errors[0]
            : `${validation.errors.length} fields need valid times before Ocht can calculate the report.`,
        tone: "error",
      });
      return;
    }

    await generateAndSaveReport({
      goal,
      targetTime,
      level,
      runs,
      stationSplits,
      stationDefinitions: activeStationDefinitions,
      raceFormat,
      officialFinishTime,
      trainingContext,
      raceEvent: official.event,
    });
  }

  function loadReport(report: SavedReport) {
    const loadedAnalysis = analysisForReport(report);

    setRaceFormat(report.raceFormat ?? "hyrox");
    if (report.raceFormat === "custom" && report.stationDefinitions) {
      setCustomStations(report.stationDefinitions);
    }
    setGoal(report.goal);
    setTargetTime(report.targetTime);
    setOfficialFinishTime(report.officialFinishTime ?? "");
    setOfficialRace(draftFromRaceEvent(report.raceEvent));
    setCurrentReportId(report.id);
    setLevel(report.level);
    setRuns(report.runs);
    setStationSplits(report.stationSplits);
    setTrainingContext(report.trainingContext ?? emptyTrainingContext);
    setAnalysis(loadedAnalysis);
    setViewingSavedReport(true);
    setActiveTab("new");
    trackEvent("saved_report_loaded", {
      race_format: report.raceFormat ?? "hyrox",
      signed_in: Boolean(user),
    });
    window.requestAnimationFrame(() => {
      reportRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    });
  }

  // Deleting is undoable: the report leaves the list at once and an Undo
  // toast is offered. Signed-in deletes only reach the server once the undo
  // window closes, so closing the tab early keeps the report rather than
  // losing it. Guests' local storage updates immediately and Undo restores it.
  async function commitRemoteDelete(pending: PendingDelete) {
    try {
      for (const item of pending.items) {
        await deleteRemoteReport(item.report.id);
      }
      trackEvent("saved_report_deleted", {
        signed_in: true,
        count: pending.items.length,
      });
    } catch (error) {
      restoreReport(pending);
      setToast({
        id: Date.now(),
        title: "Report not deleted",
        message:
          error instanceof Error
            ? error.message
            : "The server could not delete this report.",
        tone: "error",
      });
    }
  }

  function flushPendingDelete() {
    const pending = pendingDeleteRef.current;
    if (!pending) {
      return;
    }
    window.clearTimeout(pending.timer);
    pendingDeleteRef.current = null;
    if (pending.remote) {
      void commitRemoteDelete(pending);
    }
  }

  function restoreReport(pending: PendingDelete) {
    setSavedReports((current) => {
      const next = [...current];
      // Re-insert in original order so each lands back at its old position.
      for (const item of [...pending.items].sort((a, b) => a.index - b.index)) {
        if (next.some((report) => report.id === item.report.id)) {
          continue;
        }
        next.splice(Math.min(item.index, next.length), 0, item.report);
      }
      if (!pending.remote) {
        saveReports(next);
      }
      return next;
    });
  }

  function deleteReports(reportIds: string[], kind: "race" | "duplicates" = "race") {
    flushPendingDelete();

    const ids = new Set(reportIds);
    const items = savedReports
      .map((report, index) => ({ report, index }))
      .filter((item) => ids.has(item.report.id));
    if (items.length === 0) {
      return;
    }

    const nextReports = savedReports.filter((report) => !ids.has(report.id));
    const remote = Boolean(user);

    setSavedReports(nextReports);
    if (!remote) {
      saveReports(nextReports);
      trackEvent("saved_report_deleted", { signed_in: false, count: items.length });
    }

    const pending: PendingDelete = {
      items,
      remote,
      timer: window.setTimeout(() => {
        if (pendingDeleteRef.current === pending) {
          pendingDeleteRef.current = null;
          if (remote) {
            void commitRemoteDelete(pending);
          }
        }
      }, UNDO_DELETE_MS),
    };
    pendingDeleteRef.current = pending;

    setToast({
      id: Date.now(),
      title: kind === "duplicates" ? "Duplicates removed" : "Report deleted",
      message:
        kind === "duplicates"
          ? `${items.length} duplicate ${items.length === 1 ? "save" : "saves"} removed from your history.`
          : items.length === 1
            ? `${formatTime(items[0].report.finishSeconds)} race removed from your history.`
            : `${formatTime(items[0].report.finishSeconds)} race and its ${items.length - 1} duplicate ${items.length === 2 ? "save" : "saves"} removed.`,
      tone: "success",
      action: {
        label: "Undo",
        onAction: () => {
          if (pendingDeleteRef.current !== pending) {
            return;
          }
          window.clearTimeout(pending.timer);
          pendingDeleteRef.current = null;
          restoreReport(pending);
          setToast(null);
        },
      },
    });
  }

  const activeAnalysis = analysis ?? preview;
  const isExperiencedUser = hasGeneratedReportEver || savedReports.length > 0;
  const hasReportInput =
    Boolean(analysis) ||
    Boolean(targetTime.trim()) ||
    runs.some((split) => Boolean(split.trim())) ||
    Object.values(stationSplits).some((split) => Boolean(split?.trim()));

  useEffect(() => {
    setCustomTemplates(loadCustomTemplates());
    setOnboardingDismissed(
      window.localStorage.getItem(onboardingDismissedKey) === "true",
    );
    setBeginnerGuideDismissed(
      window.localStorage.getItem(beginnerGuideDismissedKey) === "true",
    );

    const experienced =
      window.localStorage.getItem(hasGeneratedReportKey) === "true";

    if (experienced) {
      setHasGeneratedReportEver(true);
    }

    // A saved choice (Settings › Appearance) wins; otherwise returning users
    // start with the beginner hints collapsed.
    const savedHints = readShowHints();
    if (savedHints !== null) {
      setShowHints(savedHints);
    } else if (experienced) {
      setShowHints(false);
    }

    setAvatarPatch(readAvatarPatch());

    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    if (tabParam === "history" || tabParam === "compare" || tabParam === "records") {
      setActiveTab(tabParam);
      window.history.replaceState({}, "", window.location.pathname);
    }

    // /app?open=latest (e.g. "View archetype" after a live race) opens the
    // newest saved report once the saved list has loaded.
    if (params.get("open") === "latest") {
      openLatestOnLoadRef.current = true;
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (openLatestOnLoadRef.current && savedReports[0]) {
      openLatestOnLoadRef.current = false;
      loadReport(savedReports[0]);
    }
    // loadReport is a plain function re-created each render; this only needs
    // to react to the saved list arriving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedReports]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sampleParam = params.get("sample");
    const authParam = params.get("auth");

    if (sampleParam === "1") {
      applyReportPreset(sampleReportPreset);
    }

    if (authParam === "login" || authParam === "signup") {
      setAuthRequest({ mode: authParam, intent: null, id: Date.now() });
    }

    if (sampleParam || authParam) {
      window.history.replaceState({}, "", window.location.pathname);
    }
    // Intentionally mount-only: reads the URL's initial ?sample=/?auth=
    // params once and strips them via replaceState. applyReportPreset is
    // unmemoized (a new reference every render), so adding it here would
    // just make this effect fire on every render instead of once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialSession() {
      try {
        const currentUser = await getCurrentUser();

        if (cancelled) {
          return;
        }

        setUser(currentUser);

        if (currentUser) {
          setLevel(currentUser.defaultLevel);
          setSavedReports(await loadRemoteReports());
        } else {
          setSavedReports(loadSavedReports());
        }
      } catch {
        if (!cancelled) {
          setSavedReports(loadSavedReports());
          setToast({
            id: Date.now(),
            title: "Using device storage",
            message: "Ocht could not reach the account API.",
            tone: "error",
          });
        }
      } finally {
        if (!cancelled) {
          setAuthLoading(false);
        }
      }
    }

    void loadInitialSession();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const checkoutStatus = params.get("checkout");
    const returnToParam = params.get("return_to");
    // The server already validates return_to before embedding it in the Stripe
    // redirect URL, but re-check here too in case someone hand-edits the address bar.
    const returnTo =
      returnToParam &&
      returnToParam.startsWith("/") &&
      !returnToParam.startsWith("//")
        ? returnToParam
        : null;

    function goToReturnDestination() {
      if (returnTo) {
        window.location.href = returnTo;
      }
    }

    if (checkoutStatus === "success") {
      trackEvent("checkout_returned", {
        status: "success",
      });
      setCheckoutReturn({ phase: "confirming", returnTo });
      void pollAccountStatus(true)
        .then((confirmed) => {
          setCheckoutReturn({ phase: confirmed ? "success" : "slow", returnTo });
        })
        .finally(() => setBillingLoading(false));
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (checkoutStatus === "cancelled") {
      trackEvent("checkout_returned", {
        status: "cancelled",
      });
      setCheckoutReturn({ phase: "cancelled", returnTo });
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (checkoutStatus === "billing") {
      trackEvent("billing_portal_returned");
      setToast({
        id: Date.now(),
        title: "Billing updated",
        message: "Refreshing your account status.",
        tone: "success",
      });
      void pollAccountStatus()
        .then((confirmed) => {
          if (!confirmed) {
            setToast({
              id: Date.now(),
              title: "Still refreshing your account",
              message:
                "This is taking longer than usual. Refresh in a moment if this doesn't update on its own.",
              tone: "error",
            });
          }
        })
        .finally(() => {
          setBillingLoading(false);
          goToReturnDestination();
        });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const stravaStatus = new URLSearchParams(window.location.search).get("strava");

    if (stravaStatus === "connected") {
      setToast({
        id: Date.now(),
        title: "Connected to Strava",
        message: "Your training data is syncing in the background.",
        tone: "success",
      });
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (stravaStatus === "error") {
      setToast({
        id: Date.now(),
        title: "Strava connection failed",
        message: "Something went wrong. Please try connecting again.",
        tone: "error",
      });
      window.history.replaceState({}, "", window.location.pathname);
    }

    if (stravaStatus === "insufficient_scope") {
      setToast({
        id: Date.now(),
        title: "Strava permissions required",
        message: "Please grant activity access when connecting Strava.",
        tone: "error",
      });
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!user) return;

    async function loadStravaProfile() {
      try {
        const res = await fetch("/api/strava/profile");
        if (!res.ok) return;
        const data = (await res.json()) as {
          profile: {
            runsPerWeek: number | null;
            weeklyDistanceKm: number | null;
            longestRunKm: number | null;
            hardRunsPerWeek: number | null;
            restDaysPerWeek: number | null;
          } | null;
        };
        if (!data.profile) return;

        setStravaConnected(true);
        const p = data.profile;
        setTrainingContext((current) => {
          if (hasTrainingContext(current)) return current;
          return {
            ...current,
            runsPerWeek: p.runsPerWeek != null ? String(Math.round(p.runsPerWeek * 10) / 10) : current.runsPerWeek,
            weeklyDistanceKm: p.weeklyDistanceKm != null ? String(p.weeklyDistanceKm) : current.weeklyDistanceKm,
            longestRunKm: p.longestRunKm != null ? String(p.longestRunKm) : current.longestRunKm,
            hardRunsPerWeek: p.hardRunsPerWeek != null ? String(Math.round(p.hardRunsPerWeek * 10) / 10) : current.hardRunsPerWeek,
            restDaysPerWeek: p.restDaysPerWeek != null ? String(p.restDaysPerWeek) : current.restDaysPerWeek,
          };
        });
      } catch {
        // Strava profile is optional — ignore failures silently
      }
    }

    void loadStravaProfile();
  }, [user]);

  // The button hides itself once the page is back at the top, so focus moves
  // to the start of the content instead of staying on a hidden control.
  function scrollToTop() {
    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    document.getElementById("main-content")?.focus({ preventScroll: true });
  }

  useEffect(() => {
    function handleScroll() {
      const footer = document.querySelector<HTMLElement>(".site-footer");
      const footerOverlap = footer
        ? Math.max(0, window.innerHeight - footer.getBoundingClientRect().top)
        : 0;

      setShowScrollTop(window.scrollY > 560);
      setScrollTopBottom(footerOverlap > 0 ? footerOverlap + 16 : 22);
    }

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
    };
  }, []);

  useEffect(() => {
    // Errors stay until dismissed or replaced; only confirmations auto-clear.
    if (!toast || toast.tone === "error") {
      return;
    }

    const timeoutId = window.setTimeout(() => setToast(null), 4600);

    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  useEffect(() => {
    if (!demoOpen) {
      return;
    }

    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setDemoOpen(false);
      }
    }

    window.addEventListener("keydown", closeOnEscape);

    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [demoOpen]);


  return (
    <>
      {process.env.NODE_ENV !== "production" && <DevModeBadge />}
      <SiteHeader
        brandHref="/app"
        actions={
          <>
            <UpcomingEventsMenu />
            <AuthPanel
              user={user}
              loading={authLoading || reportsLoading}
              distanceUnit={distanceUnit}
              onDistanceUnitChange={setDistanceUnit}
              avatar={avatar}
              onLogin={handleLogin}
              onSignup={handleSignup}
              authRequest={authRequest}
              onStartTrial={() => startCheckoutFlow(true)}
            />
          </>
        }
      >
        <nav className="tab-bar" aria-label="Report navigation">
          <button
            className={activeTab === "new" ? "tab-bar__tab is-active" : "tab-bar__tab"}
            aria-current={activeTab === "new" ? "page" : undefined}
            type="button"
            onClick={() => selectTab("new")}
          >
            <svg
              className="tab-bar__icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
            <span className="tab-bar__label">New report</span>
          </button>
          <button
            className={
              activeTab === "history" ? "tab-bar__tab is-active" : "tab-bar__tab"
            }
            aria-current={activeTab === "history" ? "page" : undefined}
            type="button"
            onClick={() => {
              selectTab("history");
              trackEvent("history_opened", {
                signed_in: Boolean(user),
                report_count: savedReports.length,
              });
            }}
          >
            <svg
              className="tab-bar__icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 3h18v18H3z" />
              <path d="M3 9h18M9 21V9" />
            </svg>
            <span className="tab-bar__label">Progress</span>
            {savedReports.length > 0 ? (
              <span aria-label={`${savedReports.length} saved reports`}>{savedReports.length}</span>
            ) : null}
          </button>
          <Link
            href="/app/live"
            className="tab-bar__tab tab-bar__record"
            onClick={() =>
              trackEvent("live_session_entry_clicked", { signed_in: Boolean(user) })
            }
          >
            <span className="tab-bar__record-rings" aria-hidden="true">
              <span className="tab-bar__record-ring" />
              <span className="tab-bar__record-ring" />
            </span>
            <RecordBadge className="tab-bar__record-badge" />
            <span className="tab-bar__label">Record</span>
          </Link>
          <button
            className={
              activeTab === "compare" ? "tab-bar__tab is-active" : "tab-bar__tab"
            }
            aria-current={activeTab === "compare" ? "page" : undefined}
            type="button"
            onClick={() => {
              selectTab("compare");
              trackEvent("compare_reports_opened", {
                signed_in: Boolean(user),
                report_count: savedReports.length,
              });
            }}
          >
            <svg
              className="tab-bar__icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M4 20V10M10 20V4M16 20v-7M20 20H2" />
            </svg>
            <span className="tab-bar__label">Compare</span>
          </button>
          <button
            className={
              activeTab === "records" ? "tab-bar__tab is-active" : "tab-bar__tab"
            }
            aria-current={activeTab === "records" ? "page" : undefined}
            type="button"
            onClick={() => {
              selectTab("records");
              trackEvent("records_tab_opened", {
                signed_in: Boolean(user),
                report_count: savedReports.length,
              });
            }}
          >
            <svg
              className="tab-bar__icon"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="7" />
              <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88" />
            </svg>
            <span className="tab-bar__label">Records</span>
          </button>
        </nav>
      </SiteHeader>
    <main id="main-content" tabIndex={-1}>

      {/* Wait for the session so returning athletes never see the hero flash and collapse. */}
      {!authLoading && activeTab === "new" && !(isExperiencedUser && savedReports[0]) ? (
        <Hero
          showHints={showHints}
          onAnalyse={handleCreateOnboardingReport}
          onLoadSample={() =>
            applyReportPreset(sampleReportPreset)
          }
          onShowHintsChange={(show) => {
            setShowHints(show);
            persistShowHints(show);
          }}
        />
      ) : null}

      {user?.subscription === "PAST_DUE" ? (
        <section className="past-due-banner" role="status" aria-labelledby="past-due-title">
          <div>
            <strong id="past-due-title">Your last Premium payment didn&apos;t go through</strong>
            <p>Update your card to keep your race plan and gold thread. Nothing is lost while you sort it.</p>
          </div>
          <a className="btn btn--cut btn--sm past-due-banner__cta" href="/settings?section=billing">
            Update payment
          </a>
        </section>
      ) : null}

      {!authLoading && user && !onboardingDismissed ? (
        <OnboardingChecklist
          user={user}
          savedReportCount={savedReports.length}
          billingLoading={billingLoading}
          onCreateReport={handleCreateOnboardingReport}
          onResendVerification={handleResendVerification}
          onStartCheckout={handleStartCheckout}
          onDismiss={dismissOnboarding}
        />
      ) : null}

      <section className="workspace">

        {activeTab === "new" ? (
          <>
            {isExperiencedUser && savedReports[0] && !viewingSavedReport ? (
              <ResumeStrip
                report={savedReports[0]}
                onOpenReport={() => loadReport(savedReports[0])}
              />
            ) : null}
            {viewingSavedReport ? null : (
              <SplitForm
                raceFormat={raceFormat}
                fullReportUnlocked={fullReportUnlocked}
                showStartGuide={!isExperiencedUser}
                onShowGuide={() => {
                  setDemoOpen(true);
                  trackEvent("beginner_demo_opened");
                }}
                goal={goal}
                targetTime={targetTime}
                officialFinishTime={officialFinishTime}
                officialRace={officialRace}
                onOfficialRaceChange={setOfficialRace}
                level={level}
                runs={runs}
                stationDefinitions={activeStationDefinitions}
                stationSplits={stationSplits}
                trainingContext={trainingContext}
                stravaConnected={stravaConnected}
                livePreview={preview}
                errors={validationErrors}
                fieldErrors={fieldErrors}
                customTemplates={customTemplates}
                onRaceFormatChange={applyRaceFormat}
                onCustomFormatClick={activateCustomFormat}
                showCustomUpsell={customUpsellOpen && !fullReportUnlocked}
                onUnlockCustom={() => {
                  setCustomUpsellOpen(false);
                  if (user) {
                    void handleStartCheckout();
                  } else {
                    setAuthRequest({ mode: "signup", intent: "checkout", id: Date.now() });
                  }
                }}
                onDismissCustomUpsell={() => setCustomUpsellOpen(false)}
                onAddRun={addRunSplit}
                onRemoveRun={removeRunSplit}
                onAddCustomStation={addCustomStation}
                onRemoveCustomStation={removeCustomStation}
                onCustomStationLabelChange={updateCustomStationLabel}
                onSaveCustomTemplate={saveCurrentCustomTemplate}
                onLoadCustomTemplate={(template) =>
                  applyReportPreset(template)
                }
                onDeleteCustomTemplate={deleteCustomTemplate}
                onGoalChange={setGoal}
                onTargetTimeChange={updateTargetTime}
                onOfficialFinishChange={setOfficialFinishTime}
                onLevelChange={setLevel}
                onRunChange={updateRun}
                onStationChange={updateStation}
                onTrainingContextChange={updateTrainingContext}
                onLoadSample={() =>
                  applyReportPreset(sampleReportPreset)
                }
                onResetDefaults={() =>
                  applyReportPreset(buildUserDefaultPreset(user))
                }
                onClearForm={() => {
                  setTrainingContext(emptyTrainingContext);
                  applyReportPreset(
                    buildEmptyPresetForCurrentFormat({
                      raceFormat,
                      level,
                      runCount: runs.length,
                      stationDefinitions: activeStationDefinitions,
                    }),
                  );
                }}
                onSubmit={handleSubmit}
              />
            )}

            {viewingSavedReport ? (
              <div className="saved-report-bar">
                <div>
                  <p className="eyebrow">Saved report</p>
                  <strong>You are viewing a past report</strong>
                </div>
                <button
                  className="btn btn--secondary"
                  type="button"
                  onClick={() => {
                    setViewingSavedReport(false);
                    window.requestAnimationFrame(() => {
                      document
                        .querySelector<HTMLElement>(".split-form")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    });
                  }}
                >
                  Edit splits
                </button>
              </div>
            ) : null}

            <div ref={reportRef} className="report-anchor">
              {hasReportInput && canMarkOfficial && currentReport ? (
                <OfficialRaceCard
                  key={currentReport.id}
                  raceFormat={currentReport.raceFormat ?? "hyrox"}
                  suggestedDate={currentReport.createdAt.slice(0, 10)}
                  onSave={markCurrentReportOfficial}
                  onDismiss={() =>
                    setOfficialPromptDismissed((ids) => [...ids, currentReport.id])
                  }
                />
              ) : null}
              {hasReportInput ? (
                <ReportPanel
                  analysis={activeAnalysis}
                  distanceUnit={distanceUnit}
                  athleteName={user?.name ?? ""}
                  avatar={avatar}
                  hasGeneratedReport={Boolean(analysis)}
                  fullReportUnlocked={fullReportUnlocked}
                  signedIn={Boolean(user)}
                  billingLoading={billingLoading}
                  showHints={showHints}
                  savedReports={savedReports}
                  onStartCheckout={handleStartCheckout}
                  onJoinThenUnlock={() =>
                    setAuthRequest({ mode: "signup", intent: "checkout", id: Date.now() })
                  }
                  trainingContext={trainingContext}
                  patchCollection={patchCollection}
                  currentPatch={patchForReport(patchCollection, currentReportId)}
                  sealedChapter={currentSealedChapter}
                  sealedChapterIndex={
                    currentSealedChapter ? tainProgress.chapters.indexOf(currentSealedChapter) : 0
                  }
                  chapterRace={currentReportId ? describeRace(currentReportId) : null}
                  tainEarnedCount={tainProgress.earnedCount}
                />
              ) : (
                <div className="empty-state empty-state--report">
                  <span className="empty-state__mark" aria-hidden="true">
                    <OchtShield size={40} />
                  </span>
                  <h3>Your race file is empty</h3>
                  <p>
                    Add a target, run splits and station times to unlock the math
                    engine, race flow, archetype, roxzone, readiness and leaks.
                  </p>
                </div>
              )}
            </div>
          </>
        ) : activeTab === "history" ? (
          <>
            <ProgressDashboard reports={savedReports} />
            <StationTrends reports={savedReports} />
            <RaceLogbook
              reports={savedReports}
              storageLabel={
                user ? "Saved to your account" : "Saved in this browser"
              }
              loading={reportsLoading}
              onLoadReport={loadReport}
              onDeleteRace={(ids) => deleteReports(ids, "race")}
              onRemoveDuplicates={(ids) => deleteReports(ids, "duplicates")}
              onCompare={(previous, report) => {
                setCompareSeed({ a: previous.id, b: report.id });
                selectTab("compare");
              }}
            />
          </>
        ) : activeTab === "records" ? (
          <div className="records-tab">
            <nav className="records-view" aria-label="Records view">
              {(
                [
                  ["bests", "Bests"],
                  ["patches", "Patches"],
                  ["tain", "Táin"],
                ] as const
              ).map(([view, label]) => (
                <button
                  key={view}
                  type="button"
                  className={recordsView === view ? "records-view__tab is-active" : "records-view__tab"}
                  aria-pressed={recordsView === view}
                  onClick={() => setRecordsView(view)}
                >
                  {label}
                  {view === "tain" && !fullReportUnlocked ? (
                    <span className="records-view__premium">Premium</span>
                  ) : null}
                </button>
              ))}
            </nav>
            {recordsView === "tain" && !fullReportUnlocked ? (
              <TainLockedPreview
                progress={tainProgress}
                signedIn={Boolean(user)}
                billingLoading={billingLoading}
                onStartTrial={() => void handleStartCheckout()}
                onJoinThenUnlock={() =>
                  setAuthRequest({ mode: "signup", intent: "checkout", id: Date.now() })
                }
              />
            ) : recordsView === "tain" ? (
              <TainMap
                progress={tainProgress}
                describeRace={describeRace}
                onOpenReport={(reportId) => {
                  const report = savedReports.find((item) => item.id === reportId);
                  if (report) loadReport(report);
                }}
              />
            ) : recordsView === "patches" ? (
              <PatchPanel
                collection={patchCollection}
                onOpenReport={(reportId) => {
                  const report = savedReports.find((item) => item.id === reportId);
                  if (report) loadReport(report);
                }}
                onAddRace={() => selectTab("new")}
              />
            ) : (
            <>
            <nav className="records-tab__format-nav" aria-label="Race format">
              <button
                type="button"
                className={
                  recordsFormatTab === "hyrox"
                    ? "records-tab__format is-active"
                    : "records-tab__format"
                }
                onClick={() => setRecordsFormatTab("hyrox")}
              >
                HYROX
              </button>
              <button
                type="button"
                className={
                  recordsFormatTab === "tryka"
                    ? "records-tab__format is-active"
                    : "records-tab__format"
                }
                onClick={() => setRecordsFormatTab("tryka")}
              >
                TRYKA
              </button>
              <button
                type="button"
                className={
                  recordsFormatTab === "custom"
                    ? "records-tab__format is-active"
                    : "records-tab__format"
                }
                onClick={() => setRecordsFormatTab("custom")}
              >
                Custom
              </button>
            </nav>
            <RecordsBoard
              reports={savedReports.filter((report) => {
                const format = report.raceFormat ?? "hyrox";

                if (recordsFormatTab === "tryka") {
                  return format === "tryka800" || format === "tryka500";
                }

                return format === recordsFormatTab;
              })}
              formatLabel={
                recordsFormatTab === "hyrox"
                  ? "HYROX"
                  : recordsFormatTab === "tryka"
                    ? "TRYKA"
                    : "Custom"
              }
              onSelectReport={setSelectedPbReport}
            />
            <ArchetypeAchievements reports={savedReports} />
            </>
            )}
          </div>
        ) : (
          <CompareRaces
            key={`${compareSeed.a}|${compareSeed.b}`}
            reports={savedReports}
            initialAId={compareSeed.a}
            initialBId={compareSeed.b}
          />
        )}
      </section>

      <button
        className={`btn btn--secondary btn--cut scroll-top ${showScrollTop ? "scroll-top--visible" : ""}`}
        type="button"
        style={{ bottom: `${scrollTopBottom}px` }}
        onClick={scrollToTop}
        aria-hidden={!showScrollTop}
        tabIndex={showScrollTop ? 0 : -1}
      >
        Back to top
      </button>

      {showSplash ? (
        <AppLaunchSplash
          ready={!authLoading}
          onDone={() => setShowSplash(false)}
          score={latestScore}
          tierLabel={latestScore !== undefined ? tierFor(latestScore).label : undefined}
        />
      ) : null}
      {generatingReport ? <ReportGenerationOverlay /> : null}
      {showResultsReveal && analysis ? (
        <ResultsReveal
          analysis={analysis}
          isNewPB={revealIsPb}
          patch={revealPatch}
          chapters={revealChapters}
          tainLocked={!fullReportUnlocked}
          onUnlockTain={() => {
            setShowResultsReveal(false);
            setRecordsView("tain");
            selectTab("records");
          }}
          onViewMap={() => {
            setShowResultsReveal(false);
            setRecordsView("tain");
            selectTab("records");
          }}
          onViewPatches={openPatchPanel}
          onMarkOfficial={
            canMarkOfficial
              ? () => {
                  setShowResultsReveal(false);
                  window.requestAnimationFrame(() => {
                    document
                      .querySelector<HTMLElement>(".official-race-card")
                      ?.scrollIntoView({ behavior: "smooth", block: "center" });
                  });
                }
              : undefined
          }
          onClose={() => {
            const doc = document as Document & {
              startViewTransition?: (callback: () => void) => {
                finished: Promise<void>;
              };
            };
            const reduceMotion = window.matchMedia(
              "(prefers-reduced-motion: reduce)",
            ).matches;

            if (!doc.startViewTransition || reduceMotion) {
              setShowResultsReveal(false);
              window.requestAnimationFrame(() => {
                reportRef.current?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              });
              return;
            }

            // Shared-element morph: the reveal's finish time and the cockpit
            // time carry the same view-transition name (the cockpit only for
            // the duration of this transition, so the two never coexist).
            let cockpitTime: HTMLElement | null = null;
            const transition = doc.startViewTransition(() => {
              flushSync(() => setShowResultsReveal(false));
              cockpitTime = document.querySelector<HTMLElement>(
                ".race-cockpit__hero strong",
              );
              cockpitTime?.classList.add("is-finish-morph");
              reportRef.current?.scrollIntoView({ block: "start" });
            });
            transition.finished.finally(() => {
              (cockpitTime as HTMLElement | null)?.classList.remove(
                "is-finish-morph",
              );
            });
          }}
          onViewArchetype={() => {
            setShowResultsReveal(false);
            window.requestAnimationFrame(() => {
              document.getElementById("report-profile")?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            });
          }}
        />
      ) : null}

      {checkoutReturn ? (
        <CheckoutReturnDialog
          phase={checkoutReturn.phase}
          athleteName={user?.name ?? ""}
          raceCount={patchCollection.patches.length}
          returnLabel={checkoutReturn.returnTo?.startsWith("/settings") ? "Settings" : null}
          onContinue={() => {
            const destination = checkoutReturn.returnTo;
            setCheckoutReturn(null);
            if (destination) {
              window.location.href = destination;
            } else {
              document.getElementById("report-plan")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }}
          onCheckAgain={() => {
            const destination = checkoutReturn.returnTo;
            setCheckoutReturn({ phase: "confirming", returnTo: destination });
            void pollAccountStatus(true)
              .then((confirmed) =>
                setCheckoutReturn({ phase: confirmed ? "success" : "slow", returnTo: destination }),
              )
              .finally(() => setBillingLoading(false));
          }}
          onClose={() => {
            const destination = checkoutReturn.returnTo;
            setCheckoutReturn(null);
            if (destination) window.location.href = destination;
          }}
        />
      ) : null}
      <Toast toast={toast} onDismiss={() => setToast(null)} />
      {demoOpen ? (
        <DemoModal
          onClose={() => setDemoOpen(false)}
          onLoadSample={loadSampleFromDemo}
          onEnterOwn={() => dismissBeginnerGuide("beginner_demo_enter_own")}
        />
      ) : null}
      {selectedPbReport && (() => {
        const analysis = analysisForReport(selectedPbReport);
        return (
          <PbArchetypeModal onClose={() => setSelectedPbReport(null)}>
              <div className="pb-archetype-modal__header">
                <p className="pb-archetype-modal__date">
                  {new Date(selectedPbReport.createdAt).toLocaleDateString(undefined, {
                    day: "numeric", month: "long", year: "numeric",
                  })} · {formatTime(selectedPbReport.finishSeconds)}
                </p>
                <button
                  type="button"
                  className="modal-close"
                  onClick={() => setSelectedPbReport(null)}
                  aria-label="Close"
                >
                  ×
                </button>
              </div>
              <AthleteArchetypeCard analysis={analysis} />
          </PbArchetypeModal>
        );
      })()}
    </main>
    </>
  );
}

// Keyboard-safe shell for the PB archetype modal: focus moves in on open,
// stays trapped while open, Escape closes, and focus returns to the PB row.
function PbArchetypeModal({
  onClose,
  children,
}: {
  onClose: () => void;
  children: ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, onClose);

  return (
    <div
      ref={dialogRef}
      className="pb-archetype-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Athlete archetype"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="pb-archetype-modal__panel">{children}</div>
    </div>
  );
}
