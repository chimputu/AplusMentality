# Android APK download

Drop the production Android APK in this folder with **exactly** this filename:

```
public/downloads/aplus-mentality.apk
```

(The download button suggests `A-Plus-Mentality.apk` to the browser via the
`download` attribute, regardless of the hosted filename.)

## Generating the APK (PWABuilder)

1. Deploy the site with the production manifest (`public/manifest.json`) and
   service worker live — e.g. `https://aplus-mentality.vercel.app`.
2. Go to [pwabuilder.com](https://www.pwabuilder.com), enter the site URL, and
   generate the Android package (TWA via Bubblewrap).
3. Download the generated `.apk` and place it here as
   `public/downloads/aplus-mentality.apk`.
4. Commit and deploy. The `/download` page, footer button, landing card, and
   Android banner already link to `/downloads/aplus-mentality.apk` with the
   correct `application/vnd.android.package-archive` MIME type (see
   `next.config.ts` headers for `/downloads/:path*`).

## Alternative hosting (Cloudflare R2 / GitHub Releases)

Set the environment variable `NEXT_PUBLIC_APK_DOWNLOAD_URL` to the absolute
hosted URL (e.g. `https://pub-….r2.dev/aplus-mentality.apk` or a GitHub
Releases asset URL) and redeploy. All download buttons/cards/banner pick it up
automatically; no local file is needed in that case.
