# Rinku Kotarya Farmer

A responsive Hindi farmer website for Rinku Kotarya, Panduwa, Bara, Prayagraj, Uttar Pradesh.

## Features
- Responsive farm-themed homepage and sections for farmer introduction, farming, gallery and contact.
- WhatsApp contact link: +91 9336178418.
- Gallery images open in a larger dialog.
- Admin login and add-photo-by-HTTPS-URL feature.
- Express API and optional PostgreSQL persistence.

## Run locally
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Set `ADMIN_PASSWORD` to a strong private password.
4. Optionally set `DATABASE_URL` to a PostgreSQL connection string.
5. Run `npm start` and open `http://localhost:3000`.

## Render deployment
- Create a **Web Service** from this GitHub repository.
- Runtime: Node.
- Build command: `npm install`
- Start command: `npm start`
- Add environment variable `ADMIN_PASSWORD` with a strong private value.
- For permanent gallery storage, attach a Render PostgreSQL database and set `DATABASE_URL` to its Internal Database URL. The app can start without a database, but gallery additions then stay in memory and are lost when the service restarts.
- Optional: set `DATABASE_SSL=false` only if your database connection requires SSL to be disabled.

## Important
The initial gallery pictures are sample/illustrative images from Unsplash. Replace them with real farm photos. Crop names, production details and other farm-specific claims have intentionally not been invented.
