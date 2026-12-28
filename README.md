# Kutumb City Portal

Interactive 3D township map for Kutumb City, Mirzapur. Built with Next.js, MapLibre GL and Firebase
(Firestore and Authentication). Pricing is deliberately absent from the UI, the data and the rules.

## Run locally

Needs Node 22.15 or newer.

```bash
npm install
cp .env.local.example .env.local   # then fill in the values
npm run dev
```

Without Firebase keys, `npm run dev` runs in demo mode: invented sample data and a login that accepts
anything. Demo login never works in a production build, and a production build stops if the Firebase
keys are missing.

## Check before every release

```bash
npm run verify    # lint, typecheck, tests, production build
```

## Deploy

The site is a static export: `npm run build` writes plain HTML/CSS/JS to `out/`, with no server.
It is hosted on Firebase Hosting, which also sends the security headers (see `firebase.json`).

```bash
npm run build
firebase deploy --only hosting
```

1. Set every variable from `.env.local.example` on the host, including `NEXT_PUBLIC_SITE_URL`.
   These are read at build time, so rebuild after changing one.
2. Publish the database rules: `firebase deploy --only firestore:rules`.
3. Firebase console > Authentication > Settings:
   - add the site's domain under **Authorized domains**
   - turn off **Enable create (sign-up)**, so only accounts you create can exist
4. Google Cloud console: restrict `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` to the site's domain and to the
   Map Tiles API. If Google refuses a request, the map falls back to Esri imagery by itself.
5. Serve the site over HTTPS. The headers tell browsers to insist on HTTPS for two years.

## Admins

Create the user in Firebase Authentication, then add a document at `admins/{their UID}` in Firestore
(the fields don't matter). The app can never write to `admins`.

The first admin login on an empty database offers a one-time button to load the plot layout. It
refuses to run if plots already exist, because loading marks every plot Available.

## How the data is arranged

| Firestore path | Holds | Who can read |
| --- | --- | --- |
| `townships/{id}/plots` | Plot layout, sizes, sales status | Everyone |
| `townships/{id}/plotPrivate` | Buyer name, booking reference | Admins |
| `townships/{id}/gallery`, `galleryFull` | Photos and video links | Everyone |
| `admins/{uid}` | Who is an admin | That user |

Only admins can write. `firestore.rules` also limits public plot records to a fixed list of fields; if
you add a field to `Plot`, add it to `plotFields()` too (a test checks this).

If Firestore can't be reached, visitors still get the layout from `src/lib/data/mockPlots.ts`. Sales
statuses are hidden and a notice is shown, so nobody sees a sold plot as Available.

## Map positions

- `SITE_LOCATION` (`src/lib/data/mockPlots.ts`) is the site's Google Maps location. It centres the map
  and is the Directions destination.
- `SITE_ANCHOR` positions the built-in plots and roads. Plots saved in Firestore keep their own stored
  coordinates, so changing it would pull the roads away from them.

## Layout

- `src/app`: page, error pages, metadata
- `src/components`: map, panels, admin forms, gallery
- `src/lib`: data providers, auth, routing, map helpers
- `tests`: run with `npm test`
- `public/maplibre-gl-worker.mjs`: generated before `dev` and `build`, not edited by hand
