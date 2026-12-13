# Android APK download

`aplus-mentality.apk` in this folder is the production Android APK
(currently the PWABuilder/Bubblewrap TWA build, ~3 MB). It is served at
`/downloads/aplus-mentality.apk` with the
`application/vnd.android.package-archive` MIME type (see `next.config.ts`
headers for `/downloads/:path*`).

Every download surface points at it via `APK_DOWNLOAD_URL` in
`components/apk-download.tsx`: the homepage button, hero nav, footer,
Android banner, dashboard sidebar (→ `/download` page), and the
`/download` page itself (button + QR code + install steps).

## Updating the APK

1. Generate a new Android package at [pwabuilder.com](https://www.pwabuilder.com)
   (or with Bubblewrap) for the live site URL.
2. Replace `public/downloads/aplus-mentality.apk` with the new `.apk`
   (keep the exact filename). Commit and deploy — no code change needed.
3. Keep the signing key consistent across releases or Android will refuse
   in-place upgrades over the old install.

## Alternative hosting (Cloudflare R2 / GitHub Releases)

Set `NEXT_PUBLIC_APK_DOWNLOAD_URL` to the absolute hosted URL in Vercel
and redeploy; all buttons/cards/banner pick it up automatically and the
committed file here becomes unused.
