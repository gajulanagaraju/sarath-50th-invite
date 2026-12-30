/**
 * Sarath's 50th Birthday Evite — Host Configuration
 *
 * RECOMMENDED (Large Videos & High-Res Photos on Vercel):
 *   Set SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and HOST_PIN in Vercel Project Settings -> Environment Variables.
 *   The evite automatically detects /api/config and enables direct browser-to-Supabase uploads
 *   for large videos (up to 500 MB) and multiple photos (up to 10 photos) with live progress bars.
 *
 * OPTIONAL FALLBACK (Google Sheets + Google Drive Apps Script):
 *   Paste your Apps Script Web App URL into `rsvpEndpoint` below if you prefer Google Sheets/Drive.
 */
window.INVITE_CONFIG = {
  // Live Google Sheets + Drive + Auto-Email Apps Script Web App URL
  rsvpEndpoint: "https://script.google.com/macros/s/AKfycbxXp-Wl-CRw2fij1MK_JeY84-AsEQ0SFLEJcCDMbD-i7FJNb1hsu5DnxB5sl4eUy4Lt/exec",

  // Optional: shared Google Drive or Google Photos upload folder link
  sharedVideoFolderUrl: "",

  // Confirmed Event Details (from official Nifty 50th invite card)
  eventTitle: "Sarath's Nifty 50th Birthday Celebration",
  hostedBy: "Madhavi and family",
  eventDateISO: "2027-01-09",
  eventCity: "Bengaluru, India",
  venueName: "DND The Venue",
  venueAddress: "Haralur Main Road, HSR Layout, Bengaluru 560102",
  venueMapUrl: "https://maps.app.goo.gl/pd6pZgN2tQk3QjtB7",
  eventTime: "8:00 PM IST onwards",
  dressCode: "Casual Club Wear (Come dressed to party)",
  ageLimit: "14+",
  hostContact: "Hosted with love by Madhavi and family",

  // Media limits
  maxSupabaseVideoMB: 500,
  maxDriveResumableVideoMB: 500,
  maxPhotoMB: 25,
  maxPhotoCount: 10,
  maxAppsScriptFileMB: 30
};
