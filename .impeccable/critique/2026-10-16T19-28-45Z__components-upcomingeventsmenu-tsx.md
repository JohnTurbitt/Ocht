---
target: main app header with events dropdown and 3 tabs
total_score: 14
max_score: 32
na_heuristics: 5,9
p0_count: 0
p1_count: 3
target_identity: "file:C:\\Users\\johnt\\Documents\\Ocht\\components\\UpcomingEventsMenu.tsx"
target_fingerprint: "sha256:13db9a3f9aa16ec62f8860d95581bc3c5147c8544542c34386722df5b30d3b16"
target_path: "C:\\Users\\johnt\\Documents\\Ocht\\components\\UpcomingEventsMenu.tsx"
timestamp: 2026-10-16T19-28-45Z
slug: components-upcomingeventsmenu-tsx
---
# Critique: signed-in app header (site-header + UpcomingEventsMenu)
Method: dual-agent. 14/32 (44%, Poor); H5, H9 n/a.

## Priority issues
- [P1] Guide links (HYROX/TRYKA/Pacing) leave the app into a signed-out PublicHeader; logo goes to / not /app. Fix: move guides to account menu/footer, logo -> /app, auth-aware PublicHeader. (/impeccable shape)
- [P1] Events panel 752px, no max-height/scroll; clipped at 1024x768 under a sticky header. Fix: max-height calc(100dvh - 80px) + overflow auto; compact 56px rows. (/impeccable layout)
- [P1] 641-920px breakpoint collapses header to a 177px stack (_responsive.scss:15-44). Fix: keep flex row / 3-col grid. (/impeccable adapt)
- [P2] Mobile hides nav entirely; calendar unreachable; comment claims bottom nav has it. Fix: next-race chip in mobile header. (/impeccable adapt)
- [P2] Panel content: past TRYKA events listed after future and labelled On sale; opacity .4 fails contrast; timeline node at card bottom; same badge colour HYROX/TRYKA; redundant HYROX prefix; Escape inside panel drops focus; Tab-out leaves it open; no aria-controls/role. (/impeccable polish)

## Detector
CLI 0. Browser: undersized-ui-text (countdown 10.9px, meta 10.4px, DEV badge 9.9px), nested-cards x5 (judgement call).

## Minor
Two headers differ in shield/wordmark size, sticky vs static, nav side, labels, 42 vs 44px targets; avatar chevron implies menu but is a link; trigger open state square; 'Announced' repeated; opacity used for muting.
