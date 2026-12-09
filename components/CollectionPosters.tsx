"use client";

import { RefObject } from "react";
import { formatTime } from "@/lib/analysis";
import { fullPanelSize, type Patch, type PatchCollection } from "@/lib/patches";
import { isTeamDivision, raceDivisionLabels } from "@/lib/raceEvent";
import { PatchAvatar } from "./PatchAvatar";
import { DEFAULT_PATCH, resolvePatch, type ResolvedPatch } from "@/lib/avatarPatch";
import { OchtShield } from "./OchtShield";
import { PatchArt, patchMonth } from "./PatchArt";
import { PatchBoard, patchTitle } from "./PatchPanel";
import { TainPosterArt } from "./TainMap";
import type { Chapter } from "@/lib/tain";
import { POSTER_SHIELD_FILLS, POSTER_SIZES, type PosterSize } from "./ShareCards";

// Share posters for the patch collection: one patch close-up after a race,
// and the whole panel as a season recap. Same frame as the race poster
// (brand row, headline, mono footer, fixed export palette) so they read as
// one family in the share studio.

export type CollectionHeadline = "patch" | "panel" | "chapter";

type CollectionPosterProps = {
  headline: CollectionHeadline;
  size: PosterSize;
  patch: Patch | null;
  collection: PatchCollection;
  athleteName?: string;
  avatar?: ResolvedPatch;
  showAthlete?: boolean;
  captureRef?: RefObject<HTMLDivElement | null>;
  /** For the chapter poster: the chapter this race sealed. */
  chapter?: Chapter | null;
  chapterIndex?: number;
  chapterRace?: string | null;
  tainEarnedCount?: number;
};

// Map crop proportions per export size, so the sealed place stays centred.
const CHAPTER_CROP_ASPECT: Record<PosterSize, number> = { story: 0.9, post: 1.5, square: 2.2 };

function longDate(iso: string) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function shortMonth(iso: string) {
  const label = patchMonth(iso);
  return label.charAt(0) + label.slice(1, 3).toLowerCase() + label.slice(3);
}

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function seasonLabel(first: Patch | undefined, last: Patch | undefined) {
  if (!first || !last) return "";
  const from = first.event.date.slice(0, 4);
  const to = last.event.date.slice(0, 4);
  return from === to ? `${to} season` : `${from}–${to}`;
}

export function CollectionPoster({
  headline,
  size,
  patch,
  collection,
  athleteName,
  avatar,
  showAthlete = true,
  captureRef,
  chapter = null,
  chapterIndex = 0,
  chapterRace = null,
  tainEarnedCount = 0,
}: CollectionPosterProps) {
  const { patches, milestone } = collection;
  const first = patches[0];
  const last = patches[patches.length - 1];
  const pbCount = patches.filter((item) => item.wasPb).length;
  const soloHyrox = patches.filter((item) => item.format === "hyrox" && !isTeamDivision(item.event.division));
  const best = (soloHyrox.length > 0 ? soloHyrox : patches).reduce<Patch | null>(
    (fastest, item) => (!fastest || item.finishSeconds < fastest.finishSeconds ? item : fastest),
    null,
  );
  const series = [...new Set(patches.map((item) => item.event.series))].join(" + ");
  const emptySlots = patches.length < fullPanelSize ? 1 : 0;
  const tiles = patches.length + emptySlots;
  const columns =
    size === "square" ? (tiles <= 3 ? 3 : tiles <= 8 ? 4 : 5) : tiles <= 4 ? 2 : tiles <= 9 ? 3 : 4;
  const remaining = Math.max(0, fullPanelSize - patches.length);
  const showPatch = headline === "patch" && patch;
  const showChapter = headline === "chapter" && chapter;

  return (
    <div
      className={`race-poster race-poster--${size}`}
      style={{ height: POSTER_SIZES[size].height }}
      ref={captureRef}
    >
      {showPatch ? (
        <>
          <div className="collection-poster__velcro" />
          <div className="collection-poster__velcro-fade" />
        </>
      ) : (
        <div className="race-poster__glow" />
      )}

      <div className="race-poster__top">
        <span className="race-poster__brand">
          <OchtShield size={50} fills={POSTER_SHIELD_FILLS} />
          <span>
            ocht<em>.</em>
          </span>
        </span>
        {showAthlete && athleteName ? (
          <span className="race-poster__athlete">
            <span className="race-poster__avatar">
              <PatchAvatar
                patch={avatar ?? resolvePatch(DEFAULT_PATCH, { name: athleteName, raceCount: 0, premium: false })}
                size={64}
                plain
              />
            </span>
            {athleteName}
          </span>
        ) : null}
      </div>

      {showChapter ? (
        <>
          <div className="collection-poster__visual chapter-poster__visual">
            <div className="chapter-poster__map">
              <TainPosterArt
                earnedCount={tainEarnedCount}
                focusIndex={chapterIndex}
                aspect={CHAPTER_CROP_ASPECT[size]}
              />
            </div>
          </div>
          <div className="race-poster__headline">
            <span className="race-poster__eyebrow">Chapter sealed · the Táin</span>
            <div className="chapter-poster__head">
              <span className="chapter-poster__num">{chapter.numeral}</span>
              <h2 className="race-poster__hero race-poster__hero--word">{chapter.title}</h2>
            </div>
            <p className="chapter-poster__quote">{chapter.story.split(". ")[0]}.</p>
            {chapterRace ? <div className="race-poster__sub">{chapterRace}</div> : null}
          </div>
          <div className="race-poster__bottom">
            <div className="race-poster__foot">
              <span>
                {chapter.place}
                {chapter.earnedAt ? ` · ${longDate(chapter.earnedAt)}` : ""}
              </span>
              <b>{tainEarnedCount} of 8 chapters</b>
            </div>
          </div>
        </>
      ) : showPatch ? (
        <>
          <div className="collection-poster__visual">
            <div className="collection-poster__patch">
              <PatchArt patch={patch} />
            </div>
          </div>
          <div className="race-poster__headline">
            <span className="race-poster__eyebrow">New patch · official race</span>
            <h2 className="race-poster__hero race-poster__hero--word">{patchTitle(patch)}</h2>
            <div className="race-poster__sub">
              {formatTime(patch.finishSeconds)}
              {patch.wasPb && patch.pbImprovementSeconds ? (
                <span className="race-poster__pill race-poster__pill--good">
                  PB −{formatTime(patch.pbImprovementSeconds)}
                </span>
              ) : null}
              <span className="race-poster__pill">{raceDivisionLabels[patch.event.division]}</span>
            </div>
          </div>
          <div className="race-poster__bottom">
            <div className="race-poster__foot">
              <span>{longDate(patch.event.date)}</span>
              <b>Patch {String(patch.number).padStart(2, "0")} on the panel</b>
            </div>
          </div>
        </>
      ) : (
        <>
          <div className="collection-poster__visual">
            <div
              className="collection-poster__board"
              style={{ ["--poster-cols" as string]: columns }}
            >
              <PatchBoard collection={collection} emptySlots={emptySlots} />
            </div>
          </div>
          <div className="race-poster__headline">
            <span className="race-poster__eyebrow">{seasonLabel(first, last)} · race panel</span>
            <h2 className="race-poster__hero race-poster__hero--word">
              {pbCount > 0
                ? `${plural(patches.length, "race")}. ${plural(pbCount, "PB")}.`
                : plural(patches.length, "official race")}
            </h2>
            <div className="race-poster__sub">
              {best ? `Best ${formatTime(best.finishSeconds)}` : null}
              {milestone ? (
                <span className="race-poster__pill race-poster__pill--good">{milestone.label}</span>
              ) : null}
              {series ? <span className="race-poster__pill">{series}</span> : null}
            </div>
          </div>
          <div className="race-poster__bottom">
            <div className="race-poster__foot">
              <span>
                {first && last
                  ? first.id === last.id
                    ? shortMonth(first.event.date)
                    : `${shortMonth(first.event.date)} – ${shortMonth(last.event.date)}`
                  : ""}
              </span>
              <b>{remaining > 0 ? `${remaining} to a full panel` : "Full panel"}</b>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
