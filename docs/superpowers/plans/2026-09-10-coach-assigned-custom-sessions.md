# Coach-Assigned Custom Sessions Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a coach build a custom training session from a closed picklist of real HYROX/TRYKA movements (with adjustable weight and volume), assign it to a crew, have each athlete record it live, and review results as a group — without inventing fake exercises or fake benchmarks anywhere in the pipeline.

**Architecture:** Custom templates move from `localStorage`-only to a server-owned Prisma model. The live tracker is generalized to accept any segment list instead of the three hardcoded race formats. A weight/volume-scaling formula makes the existing flat `benchmarkSec` numbers meaningful at non-competition loads. Crews and assigned sessions are new Prisma models layered on top, with a coach-review screen that is deliberately *not* the full race-report/archetype view, since a partial custom session can't support that analysis.

**Tech Stack:** Next.js App Router, Prisma/PostgreSQL, Vitest (node environment, no jsdom).

---

## Phase 1: Custom templates off `localStorage`, onto the server

This is the foundation. Nothing in Phases 2–7 works until this lands.

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `prisma/migrations/<timestamp>_add_custom_template/migration.sql` (generated)
- Modify: `lib/customTemplates.ts`
- Create: `lib/customTemplates.test.ts`
- Create: `app/api/templates/route.ts`
- Create: `app/api/templates/[id]/route.ts`
- Modify: `components/SplitForm.tsx`
- Modify: `app/app/page.tsx` (wherever `customTemplates` state is currently loaded/passed to `SplitForm`)

### Task 1.1: Add the `CustomTemplate` model

- [ ] **Step 1: Add the model to `prisma/schema.prisma`**

Add this immediately after the `RaceReport` model:

```prisma
model CustomTemplate {
  id        String   @id @default(cuid())
  ownerId   String
  owner     User     @relation(fields: [ownerId], references: [id], onDelete: Cascade)
  name      String
  segments  Json
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  @@index([ownerId])
}
```

Add the reverse relation to `User` (alongside the existing `reports RaceReport[]` line):

```prisma
  customTemplates         CustomTemplate[]
```

`segments` stores an ordered JSON array shaped like:
```ts
Array<
  | { type: "run"; distanceKm: number }
  | { type: "station"; key: StationKey; labelSet: "hyrox" | "tryka"; weightKg?: number; volumeVal?: number }
>
```
This follows the existing convention in this schema (`RaceReport.stationSplits`, `RaceReport.analysisSnapshot`, `StravaProfile.paceZonesJson` are all `Json` for flexible structured data) rather than a fully normalized child table.

- [ ] **Step 2: Generate and apply the migration**

Run: `npx prisma migrate dev --name add_custom_template`
Expected: migration file created under `prisma/migrations/`, applied to your local dev database, `Prisma Client` regenerated.

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "feat: add CustomTemplate model for server-side custom session templates"
```

### Task 1.2: Rewrite `lib/customTemplates.ts` as an API client

**Files:**
- Modify: `lib/customTemplates.ts`
- Create: `lib/customTemplates.test.ts`

- [ ] **Step 1: Write the failing test**

Create `lib/customTemplates.test.ts`:

```ts
import { describe, expect, it, vi, beforeEach } from "vitest";
import { fetchCustomTemplates, createCustomTemplate, deleteCustomTemplate } from "./customTemplates";

describe("customTemplates API client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("fetchCustomTemplates returns the templates array on success", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ templates: [{ id: "t1", name: "Leg day", segments: [] }] }),
    }) as unknown as typeof fetch;

    const templates = await fetchCustomTemplates();

    expect(templates).toEqual([{ id: "t1", name: "Leg day", segments: [] }]);
    expect(global.fetch).toHaveBeenCalledWith("/api/templates", expect.objectContaining({ method: "GET" }));
  });

  it("fetchCustomTemplates returns an empty array on a failed request", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: false, json: async () => ({ errors: ["nope"] }) }) as unknown as typeof fetch;

    const templates = await fetchCustomTemplates();

    expect(templates).toEqual([]);
  });

  it("createCustomTemplate posts the name and segments and returns the created template", async () => {
    global.fetch = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ template: { id: "t2", name: "New one", segments: [] } }),
    }) as unknown as typeof fetch;

    const result = await createCustomTemplate("New one", []);

    expect(result).toEqual({ id: "t2", name: "New one", segments: [] });
    expect(global.fetch).toHaveBeenCalledWith(
      "/api/templates",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ name: "New one", segments: [] }),
      }),
    );
  });

  it("deleteCustomTemplate returns true on success and false on failure", async () => {
    global.fetch = vi.fn().mockResolvedValue({ ok: true }) as unknown as typeof fetch;
    expect(await deleteCustomTemplate("t1")).toBe(true);

    global.fetch = vi.fn().mockResolvedValue({ ok: false }) as unknown as typeof fetch;
    expect(await deleteCustomTemplate("t1")).toBe(false);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run lib/customTemplates.test.ts`
Expected: FAIL — `fetchCustomTemplates`, `createCustomTemplate`, `deleteCustomTemplate` are not exported yet.

- [ ] **Step 3: Replace the `localStorage` implementation**

Replace the full contents of `lib/customTemplates.ts`:

```ts
export type CustomSegment =
  | { type: "run"; distanceKm: number }
  | {
      type: "station";
      key: string;
      labelSet: "hyrox" | "tryka";
      weightKg?: number;
      volumeVal?: number;
    };

export type CustomTemplate = {
  id: string;
  name: string;
  segments: CustomSegment[];
  createdAt?: string;
};

export async function fetchCustomTemplates(): Promise<CustomTemplate[]> {
  try {
    const response = await fetch("/api/templates", { method: "GET" });

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return Array.isArray(data.templates) ? data.templates : [];
  } catch {
    return [];
  }
}

export async function createCustomTemplate(
  name: string,
  segments: CustomSegment[],
): Promise<CustomTemplate | null> {
  try {
    const response = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, segments }),
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    return data.template ?? null;
  } catch {
    return null;
  }
}

export async function deleteCustomTemplate(id: string): Promise<boolean> {
  try {
    const response = await fetch(`/api/templates/${id}`, { method: "DELETE" });
    return response.ok;
  } catch {
    return false;
  }
}
```

This is a breaking change to the module's public API (sync → async, `saveCustomTemplates`/`loadCustomTemplates` → `fetchCustomTemplates`/`createCustomTemplate`/`deleteCustomTemplate`) — Task 1.4 updates every call site.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run lib/customTemplates.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/customTemplates.ts lib/customTemplates.test.ts
git commit -m "feat: replace localStorage custom templates with an API client"
```

### Task 1.3: Add the `/api/templates` routes

**Files:**
- Create: `app/api/templates/route.ts`
- Create: `app/api/templates/[id]/route.ts`

- [ ] **Step 1: Write `app/api/templates/route.ts`**

Follows the exact convention in `app/api/reports/route.ts` — `requireCurrentUser`, `guardBrowserMutation` on the mutating route, `logServerError`, `{errors: [...]}` on failure.

```ts
import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/apiAuth";
import { readString } from "@/lib/apiValidation";
import { logServerError } from "@/lib/logging";
import { prisma } from "@/lib/prisma";
import { guardBrowserMutation } from "@/lib/security";
import { CustomSegment } from "@/lib/customTemplates";

function parseSegments(value: unknown): CustomSegment[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => (typeof item === "object" && item ? (item as Record<string, unknown>) : null))
    .filter((item): item is Record<string, unknown> => item !== null)
    .map((item) => {
      if (item.type === "run") {
        const distanceKm = Number(item.distanceKm);
        return Number.isFinite(distanceKm) && distanceKm > 0
          ? ({ type: "run", distanceKm } as CustomSegment)
          : null;
      }

      if (item.type === "station") {
        const key = readString(item.key);
        const labelSet = item.labelSet === "tryka" ? "tryka" : "hyrox";

        if (!key) {
          return null;
        }

        const segment: CustomSegment = { type: "station", key, labelSet };

        if (typeof item.weightKg === "number" && Number.isFinite(item.weightKg)) {
          segment.weightKg = item.weightKg;
        }

        if (typeof item.volumeVal === "number" && Number.isFinite(item.volumeVal)) {
          segment.volumeVal = item.volumeVal;
        }

        return segment;
      }

      return null;
    })
    .filter((item): item is CustomSegment => item !== null);
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireCurrentUser(request);

    if (!user) {
      return NextResponse.json({ errors: ["Sign in required."] }, { status: 401 });
    }

    const templates = await prisma.customTemplate.findMany({
      where: { ownerId: user.id },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      templates: templates.map((t) => ({
        id: t.id,
        name: t.name,
        segments: t.segments,
        createdAt: t.createdAt,
      })),
    });
  } catch (error) {
    logServerError("Custom template list failed", error);
    return NextResponse.json({ errors: ["Templates could not be loaded."] }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const guardResponse = await guardBrowserMutation(request, {
    key: "templates-create",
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

    const body = await request.json().catch(() => null);
    const name = readString((body as Record<string, unknown>)?.name);
    const segments = parseSegments((body as Record<string, unknown>)?.segments);

    if (!name) {
      return NextResponse.json({ errors: ["Give the template a name."] }, { status: 400 });
    }

    if (segments.length === 0) {
      return NextResponse.json({ errors: ["Add at least one segment."] }, { status: 400 });
    }

    const template = await prisma.customTemplate.create({
      data: { ownerId: user.id, name, segments },
    });

    return NextResponse.json(
      { template: { id: template.id, name: template.name, segments: template.segments, createdAt: template.createdAt } },
      { status: 201 },
    );
  } catch (error) {
    logServerError("Custom template save failed", error);
    return NextResponse.json({ errors: ["Template could not be saved."] }, { status: 500 });
  }
}
```

- [ ] **Step 2: Write `app/api/templates/[id]/route.ts`**

```ts
import { NextRequest, NextResponse } from "next/server";
import { requireCurrentUser } from "@/lib/apiAuth";
import { logServerError } from "@/lib/logging";
import { prisma } from "@/lib/prisma";
import { guardBrowserMutation } from "@/lib/security";

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } },
) {
  const guardResponse = await guardBrowserMutation(request, {
    key: "templates-delete",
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

    // Scope the delete to the current user so nobody can delete another
    // account's template by guessing an id.
    const result = await prisma.customTemplate.deleteMany({
      where: { id: params.id, ownerId: user.id },
    });

    if (result.count === 0) {
      return NextResponse.json({ errors: ["Template not found."] }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    logServerError("Custom template delete failed", error);
    return NextResponse.json({ errors: ["Template could not be deleted."] }, { status: 500 });
  }
}
```

- [ ] **Step 3: Commit**

```bash
git add app/api/templates
git commit -m "feat: add /api/templates CRUD routes"
```

### Task 1.4: Wire `SplitForm` to the async API client

**Files:**
- Modify: `app/app/page.tsx` (or wherever `customTemplates`/`onSaveCustomTemplate`/`onLoadCustomTemplate`/`onDeleteCustomTemplate` are currently defined and passed into `<SplitForm>`)

- [ ] **Step 1: Find the current call site**

Run: `grep -n "customTemplates\|onSaveCustomTemplate\|onLoadCustomTemplate\|onDeleteCustomTemplate" app/app/page.tsx`

- [ ] **Step 2: Replace the synchronous handlers with async ones backed by the new API client**

The existing handlers currently call the old `loadCustomTemplates()`/`saveCustomTemplates()` synchronously against `localStorage`. Replace them with:

```ts
import { fetchCustomTemplates, createCustomTemplate, deleteCustomTemplate, CustomTemplate } from "@/lib/customTemplates";

// in the component:
const [customTemplates, setCustomTemplates] = useState<CustomTemplate[]>([]);

useEffect(() => {
  fetchCustomTemplates().then(setCustomTemplates);
}, []);

const handleSaveCustomTemplate = async () => {
  const name = /* existing name-prompt logic */ "";
  const segments = /* existing derivation of segments from current form state */ [];
  const created = await createCustomTemplate(name, segments);

  if (created) {
    setCustomTemplates((prev) => [created, ...prev]);
  }
};

const handleDeleteCustomTemplate = async (id: string) => {
  const ok = await deleteCustomTemplate(id);

  if (ok) {
    setCustomTemplates((prev) => prev.filter((t) => t.id !== id));
  }
};
```

`onLoadCustomTemplate` doesn't need to change shape — it already just takes a `CustomTemplate` object from the already-fetched list and populates the form, no network call needed there.

- [ ] **Step 3: Manual verification**

Run: `npm run dev`, open `/app`, select the Custom format, add a station, save a template, refresh the page, confirm the template is still there (proving it round-tripped through Postgres, not `localStorage`).

- [ ] **Step 4: Run the full test suite**

Run: `npm test`
Expected: all existing tests still pass (no regressions in `lib/analysis.test.ts`, `lib/preferences.test.ts`, etc.)

- [ ] **Step 5: Commit**

```bash
git add app/app/page.tsx
git commit -m "feat: wire SplitForm custom templates to the server-backed API"
```

---

## Phase 2: Live tracker accepts any segment list

**Files:**
- Modify: `components/LiveSessionSetup.tsx`
- Modify: `components/LiveSessionTracker.tsx`
- Modify: `app/app/live/page.tsx`

### Task 2.1: Generalize the segment source

- [ ] **Step 1: Read the current hardcoded format logic**

Run: `grep -n "raceFormatOptions\|RaceFormat" components/LiveSessionSetup.tsx components/LiveSessionTracker.tsx app/app/live/page.tsx`

- [ ] **Step 2: Add a `customSegments` prop path alongside the existing 3 formats**

`LiveSessionSetup` currently builds its segment list from `raceFormatOptions.find(...)`. Add a fourth path: when the page is opened with a `?templateId=` or `?assignedSessionId=` query param, fetch that template/session's `segments` (via `fetchCustomTemplates()` from Phase 1, filtered by id) and pass it straight through as the segment list — same shape the tracker already consumes (`{label, key}` pairs alternating run/station), just sourced differently. Do not change `LiveSessionTracker`'s internal tap/lap/resume logic at all — it already operates on a flat segment array, so the only change is *what populates that array before the tracker mounts*.

- [ ] **Step 3: Manual verification**

Run: `npm run dev`, save a custom template with 3 segments in `/app`, then navigate to `/app/live?templateId=<id>` and confirm the tracker starts with exactly those 3 segments instead of the HYROX/TRYKA picker.

- [ ] **Step 4: Commit**

```bash
git add components/LiveSessionSetup.tsx components/LiveSessionTracker.tsx app/app/live/page.tsx
git commit -m "feat: live tracker accepts a custom template's segment list"
```

---

## Phase 3: Weight/volume-scaled benchmarks

**Files:**
- Modify: `lib/analysis.ts`
- Modify: `lib/raceFormats.ts`
- Create: `lib/loadScaling.ts`
- Create: `lib/loadScaling.test.ts`

### Task 3.1: Add reference weight/volume to `Station`

- [ ] **Step 1: Extend the `Station` type and the 8 station rows in `lib/analysis.ts`**

```ts
export type StationVolume =
  | { type: "distance"; meters: number }
  | { type: "reps"; count: number };

export type Station = {
  key: StationKey;
  label: string;
  benchmarkSec: Record<Level, number>;
  referenceWeightKg: number | null;
  referenceVolume: StationVolume | null;
  recoverability: number;
  raceImpact: number;
  guidance: string;
};

export const stations: Station[] = [
  { key: "ski", label: "SkiErg", benchmarkSec: { starter: 300, competitive: 255, elite: 225 }, referenceWeightKg: null, referenceVolume: { type: "distance", meters: 1000 }, /* ...existing fields */ },
  { key: "sledPush", label: "Sled push", benchmarkSec: { starter: 360, competitive: 285, elite: 240 }, referenceWeightKg: 152, referenceVolume: { type: "distance", meters: 50 }, /* ... */ },
  { key: "sledPull", label: "Sled pull", benchmarkSec: { starter: 375, competitive: 300, elite: 255 }, referenceWeightKg: 103, referenceVolume: { type: "distance", meters: 50 }, /* ... */ },
  { key: "burpees", label: "Burpee broad jumps", benchmarkSec: { starter: 420, competitive: 330, elite: 285 }, referenceWeightKg: null, referenceVolume: { type: "distance", meters: 80 }, /* ... */ },
  { key: "row", label: "Row", benchmarkSec: { starter: 315, competitive: 260, elite: 235 }, referenceWeightKg: null, referenceVolume: { type: "distance", meters: 1000 }, /* ... */ },
  { key: "farmers", label: "Farmers carry", benchmarkSec: { starter: 270, competitive: 210, elite: 180 }, referenceWeightKg: 24, referenceVolume: { type: "distance", meters: 200 }, /* ... */ },
  { key: "lunges", label: "Sandbag lunges", benchmarkSec: { starter: 390, competitive: 300, elite: 255 }, referenceWeightKg: null, referenceVolume: { type: "distance", meters: 100 }, /* ... */ },
  { key: "wallBalls", label: "Wall balls", benchmarkSec: { starter: 450, competitive: 360, elite: 300 }, referenceWeightKg: null, referenceVolume: null, /* ... */ },
];
```

`wallBalls` keeps `referenceWeightKg: null` and `referenceVolume: null` — both are unverified (flagged repeatedly through this spec), so it stays unscaled rather than guessed.

- [ ] **Step 2: Run the existing analysis test suite to catch any type errors from the new required fields**

Run: `npx vitest run lib/analysis.test.ts`
Expected: PASS — this is a structural addition, not a behavior change, so existing assertions on `benchmarkSec`/leak ranking should be unaffected.

- [ ] **Step 3: Commit**

```bash
git add lib/analysis.ts
git commit -m "feat: add referenceWeightKg and referenceVolume to Station"
```

### Task 3.2: Write the scaling formula

- [ ] **Step 1: Write the failing test**

Create `lib/loadScaling.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { scaledExpectedTime } from "./loadScaling";
import { stations } from "./analysis";

const sledPush = stations.find((s) => s.key === "sledPush")!;

describe("scaledExpectedTime", () => {
  it("returns the base benchmark unchanged at the reference weight and volume", () => {
    expect(scaledExpectedTime(sledPush, "competitive", 152, 50)).toBe(285);
  });

  it("scales down proportionally at a lighter weight", () => {
    // 285 * (76/152) = 142.5
    expect(scaledExpectedTime(sledPush, "competitive", 76, 50)).toBeCloseTo(142.5, 1);
  });

  it("scales down proportionally at a shorter distance", () => {
    // 285 * (25/50) = 142.5
    expect(scaledExpectedTime(sledPush, "competitive", 152, 25)).toBeCloseTo(142.5, 1);
  });

  it("never drops below the elite floor ratio", () => {
    const result = scaledExpectedTime(sledPush, "competitive", 1, 1);
    const floor = sledPush.benchmarkSec.elite * 0.6;
    expect(result).toBe(floor);
  });

  it("returns the flat benchmark unscaled for a station with no reference weight or volume", () => {
    const wallBalls = stations.find((s) => s.key === "wallBalls")!;
    expect(scaledExpectedTime(wallBalls, "competitive", 9, 100)).toBe(wallBalls.benchmarkSec.competitive);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run lib/loadScaling.test.ts`
Expected: FAIL — `lib/loadScaling.ts` does not exist yet.

- [ ] **Step 3: Write `lib/loadScaling.ts`**

```ts
import { Level, Station } from "./analysis";

// Mirrors the role of STATION_FLOOR_RATIO in lib/analysis.ts — never predict
// a time faster than this fraction of the elite benchmark, regardless of how
// light the weight or short the volume is.
const LOAD_FLOOR_RATIO = 0.6;

export function scaledExpectedTime(
  station: Station,
  level: Level,
  weightKg: number,
  volumeVal: number,
): number {
  let time = station.benchmarkSec[level];

  if (station.referenceWeightKg) {
    time *= weightKg / station.referenceWeightKg;
  }

  if (station.referenceVolume) {
    const referenceValue =
      station.referenceVolume.type === "distance"
        ? station.referenceVolume.meters
        : station.referenceVolume.count;
    time *= volumeVal / referenceValue;
  }

  const floor = station.benchmarkSec.elite * LOAD_FLOOR_RATIO;
  return Math.max(time, floor);
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run lib/loadScaling.test.ts`
Expected: PASS (5 tests)

- [ ] **Step 5: Commit**

```bash
git add lib/loadScaling.ts lib/loadScaling.test.ts
git commit -m "feat: add weight/volume-scaled expected-time formula"
```

### Task 3.3: Fix TRYKA's slot-based benchmark reuse (surfaced while building this)

Building Phase 3 exposed a real bug worth fixing alongside it: `buildTrykaStations()` in `lib/raceFormats.ts` currently reuses the *slot's* `benchmarkSec`/`referenceWeightKg`/`referenceVolume`, not the *movement's*. E.g. TRYKA's "Farmers Carry 200m" sits under the `sledPush` slot and would silently inherit sled push's 152kg/50m reference instead of farmers carry's real 24kg/200m one.

**Files:**
- Modify: `lib/raceFormats.ts`

- [ ] **Step 1: Change `trykaStationOverrides` from a label string to a full movement reference**

```ts
const trykaStationOverrides: Record<StationKey, { label: string; movementKey: StationKey }> = {
  ski: { label: "SkiErg 1,000m", movementKey: "ski" },
  sledPush: { label: "Farmers Carry 200m", movementKey: "farmers" },
  sledPull: { label: "Ram Thrusters 60 reps", movementKey: "sledPull" }, // no HYROX equivalent movement exists yet for thrusters — tracked as a follow-up, see spec §7
  burpees: { label: "Sled Push 50m", movementKey: "sledPush" },
  row: { label: "Sled Pull 50m", movementKey: "sledPull" },
  farmers: { label: "Rower 1,000m", movementKey: "row" },
  lunges: { label: "Walking Lunges 100m", movementKey: "lunges" },
  wallBalls: { label: "Burpee Broad Jumps 80m", movementKey: "burpees" },
};

function buildTrykaStations(): Station[] {
  return (Object.keys(trykaStationOverrides) as StationKey[]).map((slotKey) => {
    const override = trykaStationOverrides[slotKey];
    const movement = stationByKey(override.movementKey);
    return { ...movement, key: slotKey, label: override.label };
  });
}
```

This makes every TRYKA-labeled entry carry the correct movement's `benchmarkSec`, `referenceWeightKg`, and `referenceVolume` — the `key` stays the slot key (so existing split-entry/report code that indexes by `StationKey` is unaffected), only the benchmark data underneath changes to match what's actually being performed.

- [ ] **Step 2: Run the full analysis suite**

Run: `npx vitest run lib/analysis.test.ts lib/loadScaling.test.ts`
Expected: PASS. If any existing test hardcoded an assumption about TRYKA sharing a specific slot's benchmark number, it will now fail loudly — that's the bug surfacing, fix the test's expectation to match the corrected (movement-based) number, not the other way around.

- [ ] **Step 3: Commit**

```bash
git add lib/raceFormats.ts
git commit -m "fix: TRYKA stations now inherit benchmark data by movement, not by slot"
```

---

## Phase 4: Crews

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `app/api/crews/route.ts`
- Create: `app/api/crews/[id]/members/route.ts`
- Create: `app/crews/page.tsx` (or wherever the app's route convention places a new top-level feature — check `app/app/page.tsx`'s tab structure first, since Crews may belong as a new tab there rather than a separate route)

### Task 4.1: Data model

- [ ] **Step 1: Add to `prisma/schema.prisma`**

```prisma
model Crew {
  id        String       @id @default(cuid())
  name      String
  ownerId   String
  owner     User         @relation("CrewOwner", fields: [ownerId], references: [id], onDelete: Cascade)
  members   CrewMember[]
  createdAt DateTime     @default(now())

  @@index([ownerId])
}

model CrewMember {
  id       String   @id @default(cuid())
  crewId   String
  crew     Crew     @relation(fields: [crewId], references: [id], onDelete: Cascade)
  userId   String
  user     User     @relation("CrewMembership", fields: [userId], references: [id], onDelete: Cascade)
  joinedAt DateTime @default(now())

  @@unique([crewId, userId])
  @@index([userId])
}
```

Add reverse relations to `User`:
```prisma
  crewsOwned    Crew[]       @relation("CrewOwner")
  crewMemberships CrewMember[] @relation("CrewMembership")
```

- [ ] **Step 2: Migrate**

Run: `npx prisma migrate dev --name add_crews`

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "feat: add Crew and CrewMember models"
```

### Task 4.2: Join-by-link

- [ ] **Step 1: `app/api/crews/route.ts`** — `POST` creates a crew owned by the current user (same auth/rate-limit/error pattern as `app/api/templates/route.ts` in Phase 1 — reuse that file as the template rather than re-deriving it).

- [ ] **Step 2: `app/api/crews/[id]/members/route.ts`** — `POST` with no body, authenticated user only, inserts a `CrewMember` row for `(crewId, currentUserId)` if not already present. This is the entire "join via invite link" mechanic — the link is just `ocht.app/crews/<id>/join`, which is a page that calls this endpoint and redirects into the crew.

- [ ] **Step 3: Commit**

```bash
git add app/api/crews
git commit -m "feat: add crew creation and join-by-link endpoints"
```

*(UI for the Crews screen itself — the leaderboard/activity-feed concept from the mockup — is a separate, larger task than fits this plan's remaining budget. Treat it as its own follow-up plan once this data layer exists; Phase 5 below only needs `Crew`/`CrewMember` to exist, not the full social UI.)*

---

## Phase 5: Coach builds and assigns a session

**Files:**
- Modify: `prisma/schema.prisma`
- Create: `app/api/assigned-sessions/route.ts`
- Create: `components/SessionPicker.tsx` (port of the artifact mockup into a real component)

### Task 5.1: Data model

- [ ] **Step 1: Add to `prisma/schema.prisma`**

```prisma
model AssignedSession {
  id         String    @id @default(cuid())
  templateId String
  template   CustomTemplate @relation(fields: [templateId], references: [id], onDelete: Cascade)
  crewId     String
  crew       Crew      @relation(fields: [crewId], references: [id], onDelete: Cascade)
  assignedById String
  assignedBy User      @relation(fields: [assignedById], references: [id], onDelete: Cascade)
  assignedAt DateTime  @default(now())
  dueBy      DateTime?
  results    SessionResult[]

  @@index([crewId])
}

model SessionResult {
  id                String          @id @default(cuid())
  assignedSessionId String
  assignedSession   AssignedSession @relation(fields: [assignedSessionId], references: [id], onDelete: Cascade)
  athleteId         String
  athlete           User            @relation(fields: [athleteId], references: [id], onDelete: Cascade)
  segmentTimes      Json
  completedAt       DateTime        @default(now())

  @@unique([assignedSessionId, athleteId])
  @@index([assignedSessionId])
}
```

Add `customTemplates CustomTemplate[]` needs a matching back-relation for `AssignedSession` too — add `assignedSessions AssignedSession[]` to `CustomTemplate`, and `crewAssignedSessions AssignedSession[]` to `Crew`.

- [ ] **Step 2: Migrate**

Run: `npx prisma migrate dev --name add_assigned_sessions`

- [ ] **Step 3: Commit**

```bash
git add prisma/schema.prisma prisma/migrations
git commit -m "feat: add AssignedSession and SessionResult models"
```

### Task 5.2: Port the picker mockup

- [ ] **Step 1: Convert the artifact's `movements` data object and `scaledExpectedTime`-equivalent logic into `components/SessionPicker.tsx`**

The artifact (`ocht-session-picker.html`, published earlier this session) already has the correct interaction model — click a tile to add it, weight/volume steppers with a live estimate, locked state for unverified movements. Port it as a real React component: `movements` becomes a lookup keyed the same way as `stations` in `lib/analysis.ts` (ideally *derived from* `stations` directly via `referenceWeightKg`/`referenceVolume`, rather than a second hand-maintained copy), and the estimate calculation calls `scaledExpectedTime` from Phase 3 instead of the mockup's inline copy of that formula.

- [ ] **Step 2: On "Assign to crew," `POST /api/assigned-sessions`**

Body: `{ templateId, crewId, dueBy? }` (the template is created via the existing `createCustomTemplate` from Phase 1 first, then referenced by id here) — same auth/rate-limit/error convention as every other mutating route in this plan.

- [ ] **Step 3: Commit**

```bash
git add components/SessionPicker.tsx app/api/assigned-sessions
git commit -m "feat: coach can build and assign a custom session to a crew"
```

---

## Phase 6: Session result review

**Files:**
- Create: `app/api/assigned-sessions/[id]/results/route.ts`
- Create: `components/SessionResultReview.tsx`

- [ ] **Step 1: `POST /api/assigned-sessions/[id]/results`** — athlete submits `segmentTimes` after finishing in the live tracker (Phase 2). Creates a `SessionResult` row.

- [ ] **Step 2: `GET /api/assigned-sessions/[id]/results`** — coach-only (verify `assignedById === currentUser.id` or crew ownership before returning), returns all `SessionResult` rows for that session plus each segment's `scaledExpectedTime` for comparison.

- [ ] **Step 3: `components/SessionResultReview.tsx`** — per §7 of the spec, this is deliberately **not** the Coach View mockup (that one needs full-race archetype/leak data a custom session doesn't have). Simpler: a ranked list per athlete of `segmentTimes[i].seconds` vs. `scaledExpectedTime(...)`, red/green same as everywhere else in the app.

- [ ] **Step 4: Commit**

```bash
git add app/api/assigned-sessions components/SessionResultReview.tsx
git commit -m "feat: coaches can review per-segment results for an assigned session"
```

---

## Phase 7: Clone a coach's template into your own library

**Files:**
- Modify: `app/api/templates/route.ts`

- [ ] **Step 1: Add a `sourceTemplateId` option to the existing `POST /api/templates` handler**

When present, copy `name`/`segments` from the source template (verifying the current user actually has access to it via a completed `SessionResult` on an `AssignedSession` referencing it, not just any template id) instead of taking them from the request body. Requires the requesting user to have an active (non-`FREE`) `subscription`, matching this plan's premium-gate convention — check `user.subscription` the same way other premium-gated routes in this codebase already do.

- [ ] **Step 2: Commit**

```bash
git add app/api/templates/route.ts
git commit -m "feat: allow cloning an assigned coach template into your own library"
```

---

## Self-Review

**Spec coverage:**
- §2 (closed picklist) → Phase 5, Task 5.2 (ports the picker).
- §3 / weight-volume amendment → Phase 3 in full.
- §4 (data model) → Phases 1, 4, 5 (Template, Crew/CrewMember, AssignedSession/SessionResult).
- §5 (live tracker) → Phase 2.
- §6 (coach → crew flow) → Phases 4 and 5.
- §7 (session review, corrected) → Phase 6, explicitly not reusing the full Coach View.
- §8 (entitlements) → Phase 7's subscription check; Phase 5/6 are deliberately free for receiving crew members (no gate added there).
- §9/§10 (open items) → Crew role formality and session expiry are still open; not silently resolved by this plan, called out again below.

**Known gaps this plan does not resolve** (carried over from the spec, not newly discovered):
- Coach role is implicitly "whoever owns the Crew" (`Crew.ownerId`) — no separate coach/member permission tier. Fine for v1, revisit if a crew ever needs co-coaches.
- Wall balls and Ram Thrusters' weight (and wall balls' reps) remain unscaled — `referenceWeightKg`/`referenceVolume` stay `null` until real numbers are confirmed, not guessed.
- No push notification for a newly assigned session — Task 5.2's UI shows it on next app open only, per spec §6.
