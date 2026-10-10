---
target: my app (app/app/page.tsx + /app/live)
total_score: 25
max_score: 40
na_heuristics: 
p0_count: 1
p1_count: 4
target_identity: "file:C:\\Users\\johnt\\Documents\\Ocht\\app\\app\\page.tsx"
target_fingerprint: "sha256:3fe7dfe622f1d9e1612e03c8649a8d18f06884ad0e35c0dcaf9ac6e5d866f456"
target_path: "C:\\Users\\johnt\\Documents\\Ocht\\app\\app\\page.tsx"
timestamp: 2026-10-10T15-40-36Z
slug: app-app-page-tsx
closed: true
---
Method: dual-agent (A: design review · B: detector + browser)

## Design Health Score — 25/40 (Acceptable)
| # | Heuristic | Score | Key Issue |
|---|---|---|---|
| 1 | Visibility of System Status | 3 | Live tracker: no total clock, no target delta, no lap confirmation |
| 2 | Match System / Real World | 3 | "Projected finish" after real race; "Click for more info" on touch; "Math Engine" |
| 3 | User Control and Freedom | 2 | Undo loses time; Clear form / Delete report instant, no undo |
| 4 | Consistency and Standards | 2 | ‹ exits unconfirmed vs Stop confirms; mixed button classes |
| 5 | Error Prevention | 2 | ~26px Undo/Stop 6px apart under TAP |
| 6 | Recognition Rather Than Recall | 3 | Live reports all titled "Race report" |
| 7 | Flexibility and Efficiency | 2 | Marketing hero every visit; no Space-to-lap |
| 8 | Aesthetic and Minimalist Design | 2 | "Load sample race" x3; duplicated metrics |
| 9 | Error Recovery | 3 | Toast covers mobile nav; disabled "Sign in to unlock" |
| 10 | Help and Documentation | 3 | Plentiful, over-layered |

## Design Specificity
Mostly specific (rounds accordion, octagon, Roxzone language, dark recording screen) inside a generic SaaS frame (in-app landing hero, generic checklist/paywall). Detector: 0 static findings / 62 files; live DOM 47 on /app, 4 on /app/live — undersized-ui-text x19 (nav labels 9.6–10.6px, chips 9.9px), low-contrast placeholders x13 (#757575 on #14241d, 3.5:1), nested-cards x12 (8 are <details>, likely FP), dark-glow (brand, FP), overused-font Inter (choice).

## Priority Issues
- [P0] Undo wipes reopened segment elapsed time (LiveSessionTracker.tsx:170-181, lib/liveSession.ts:99-104). Fix: currentSegmentStartedAt = prevStart − removed.seconds; confirm "Run 3 back to 2:10". → harden
- [P1] Live tracker controls mis-tap prone & under-informative (_live-session.scss:271-302; ‹ unconfirmed; target unused). Fix: 44px+, Stop to top bar, label next segment, haptics, total clock + target delta. → adapt
- [P1] Text too small/faint for outdoors (9.6–10.9px nav/chips; placeholders 3.5:1; live labels ~3.2:1 at 0.62rem). → typeset
- [P1] Signed-in workspace leads with marketing + triple onboarding; Training Context above required splits. → distill
- [P1] Mobile toast/scroll-top collide with fixed bottom nav (_toast.scss, _layout.scss:1104-1115,1248). → layout

## Persona Red Flags
Casey: mis-tap cluster, unconfirmed ‹, no lap haptics, 1.4s splash every open, faint labels. Jordan: ~10 start actions, empty Records/Progress without explanation, unexplained jargon, watch-integration ambiguity. Sam: whole report aria-live while typing, tabs lack selected state, no modal focus trap/Escape, laps unannounced, errors lack aria-describedby.

## Minor Observations
No undo on destructive actions; disabled "Sign in to unlock"; post-live "View archetype" lands on empty form; empty goal on live reports; dead EventsSheet; checkout-cancel as error tone; 🔥 emoji at reveal; 28 form fields without id/name.

## Questions
Record as race-week home? Why hide total time + target delta mid-race? What if the free report were only three numbers, done beautifully?
