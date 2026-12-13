# Android APK download — NOT YET PUBLISHED

Status: **APK Coming Soon.** No `.apk` is committed, and no page currently
offers a download. The homepage, footer, dashboard nav and Android banner
link to `/download`, which shows the coming-soon pill
(`components/apk-download.tsx` → `ApkComingSoonPill`).

## To publish the APK later

1. Deploy the site with the production manifest (`public/manifest.json`) and
   service worker live — e.g. `https://aplus-mentality.vercel.app`.
2. Go to [pwabuilder.com](https://www.pwabuilder.com), enter the site URL, and
   generate the Android package (TWA via Bubblewrap).
3. Host the generated `.apk` either:
   - self-hosted at `public/downloads/aplus-mentality.apk` (note:
     `next.config.ts` already serves `/downloads/:path*` with the
     `application/vnd.android.package-archive` MIME type), or
   - externally (Cloudflare R2 / GitHub Releases) via
     `NEXT_PUBLIC_APK_DOWNLOAD_URL`.
4. In the **same release**, replace `ApkComingSoonPill` with a real download
   button in `components/apk-download.tsx` and on `app/download/page.tsx`.
   Do not re-add download links to the homepage before the file exists.
