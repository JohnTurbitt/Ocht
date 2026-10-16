---
target: what is hyrox, what is tryka and pacing calculator pages
total_score: 20
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 3
target_identity: "file:C:\\Users\\johnt\\Documents\\Ocht\\app\\hyrox-pacing-calculator\\page.tsx"
target_fingerprint: "sha256:89b93eae22df16a2cb56f489ef845b1b0ed3aae9137a30d0d761964243527e32"
target_path: "C:\\Users\\johnt\\Documents\\Ocht\\app\\hyrox-pacing-calculator\\page.tsx"
timestamp: 2026-10-16T13-31-39Z
slug: app-hyrox-pacing-calculator-page-tsx
---
# Critique: guide pages + pacing calculator (combined run)
Method: dual-agent. Score 20/40 (Acceptable). H7/H10 n/a for the two explainers only; combined table scored all ten.

## Priority issues
- [P0] Mobile header broken on all three pages: nav wraps into the wordmark, "Sign up free" clipped at x=457 on 390px. Fix: shared PublicHeader; at <=760px keep Log in + CTA, move guide links to footer; aria-current. (/impeccable adapt)
- [P1] Calculator accepts nonsense (0:30, 50:00:00, 1:99:99 -> 2:40:39); live mask collapses time on backspace; hours shown as minutes. Fix: validate + plausible window, keep last good plan, mask on blur, hours in formatSegmentTime. (/impeccable harden)
- [P1] Pacing model: no roxzone, flat runs, "Athlete level" reshapes rather than scales (Elite SkiErg slower), TRYKA 500 at 1:15 -> 7:00/km silently. Fix: TYPICAL_ROXZONE_RATIO, fade curve, rename/warn. (/impeccable clarify + engine)
- [P1] Conversion path: hero CTA asks first-timers for a report; calculator only in nav; HYROX/TRYKA "vs" callouts circular; FAQ duration dodge. Fix: "Plan my first race" primary CTA to calculator with format preselected; real comparison table; real duration percentiles. (/impeccable clarify)
- [P2] Station grid omits the runs; generic 2x4 cards; mismatched column widths 44rem vs 52rem; default-colour inline links. Fix: race-sequence strip with typical splits; unify widths; lime links. (/impeccable layout)

## Detector
CLI 0 findings. Browser: HYROX 7, TRYKA 5, calculator 2 (dark-glow on primary CTA [brand], line-length 85-101ch, Inter, em-dash x13, kicker eyebrow). Lighthouse A11y 100 / BP 100 / SEO 91 (meta-description streaming false positive).

## Minor
TRYKA SkiErg copy contradiction (tryka L112); tautological station details; plan grid column order; calculator hero hand-rolled; /api/auth/me CTA flip; thin JSON-LD.
