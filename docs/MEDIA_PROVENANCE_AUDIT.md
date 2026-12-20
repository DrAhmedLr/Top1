# Media & Asset Provenance Audit

**Date:** 2026-12-20
**Status:** Resolved — 100% Clean-Room Client Assets

## Actions Completed

1. **Removed all third-party extracted client media:**
   - Deleted `apps/mobile/app/assets/extracted/` (309 files).
   - Deleted `apps/mobile/app/public/media/` and `public/media/` (1,500+ files).
   - Deleted `apps/mobile/app/src/assets/assetRegistry.ts`, `v3AssetRegistry.ts`, and `v4MediaManifest.ts`.
   - Deleted `apps/mobile/app/src/components/mascot/` (Jymbo mascot & Rive runtime bindings).
   - Replaced all client raster assets and audio MP3s with original TOP1.Fit geometric SVG components (`RankBadge`, `AvatarView`, `MuscleBodygraphSvg`), Ionicons (MIT), Figtree font (OFL 1.1), and lightweight Web Audio API synthesized micro-tones.
2. **Added clean-room manifest:** See [assets/CREDITS.md](../assets/CREDITS.md).

## Backend Exercise Names Note

- `apps/mobile/server/src/db/apkExercisesCatalog.json` provides structured exercise names, primary muscles, and equipment mappings for the search library. Consider rewriting/auditing descriptions against an original open exercise taxonomy prior to commercial App Store / Google Play release.
