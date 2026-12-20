# Sarath’s 50th Birthday Evite — Vercel + Supabase / Google Drive Setup Guide

Your evite is built for **Vercel** with direct large-file cloud uploads (**videos up to 500 MB** and **up to 10 high-resolution photos per guest**) plus a private PIN-protected **Host Vault (`/host.html`)**.

---

## Option A (Recommended for Large Videos & Photos): Connect Supabase (3 minutes)

Because guest browsers upload files straight to Supabase Storage via signed URLs issued by `/api/upload-url`, large 4K birthday videos **bypass Vercel’s 4.5 MB function limit** and upload with a live progress bar.

1. Create a free project at [supabase.com](https://supabase.com/dashboard).
2. In your Supabase project, open **SQL Editor → New Query**, paste the full contents of [`supabase/schema.sql`](supabase/schema.sql), and click **Run**.
   - This creates the `public.rsvps` table and the private `tribute-media` Storage bucket (500 MB per file).
3. Go to **Project Settings → API** in Supabase and copy:
   - **Project URL** → `SUPABASE_URL`
   - **service_role secret key** → `SUPABASE_SERVICE_ROLE_KEY` *(kept strictly on the Vercel server, never exposed to browsers)*
4. Add these Environment Variables to your Vercel project (**Vercel Dashboard → Settings → Environment Variables**, or via `vercel env add`):
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase `service_role` key
   - `HOST_PIN` = a private PIN of your choice (e.g. `sarath50`) to unlock `/host.html`
   - *(Optional)* `SHARED_VIDEO_FOLDER_URL` = a shared Google Drive / Google Photos link if you also want an extra Drive drop button
5. Redeploy (`vercel --prod`). The sidebar on the evite will automatically switch to **“Cloud tribute vault connected”**, and `/host.html` will display live headcounts, CSV export, and playable/downloadable guest videos and photos.

---

## Option B (Optional Fallback): Google Sheets + Google Drive Apps Script

If you prefer Google Sheets and Google Drive for clips and photos under 15 MB:
1. Create a Google Sheet → **Extensions → Apps Script** → paste [`google-apps-script/Code.gs`](google-apps-script/Code.gs).
2. Deploy as **Web app** (`Execute as: Me`, `Who has access: Anyone`) and paste the `/exec` URL into `rsvpEndpoint` inside [`config.js`](config.js).
3. Redeploy to Vercel (`vercel --prod`).

---

## Updating the Bangalore Venue & Timing Later

Edit `venueName`, `venueAddress`, and `eventTime` in [`config.js`](config.js) and run `vercel --prod`. The hero inset, Evening Details section, and **Save the date (.ics)** calendar download all update automatically.
