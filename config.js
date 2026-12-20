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

  // Event details (fill venueName, venueAddress, eventTime once finalized in Bangalore)
  eventTitle: "Sarath's 50th Birthday Celebration",
  hostedBy: "Madhavi and family",
  eventDateISO: "2027-01-09",
  eventCity: "Bangalore, India",
  venueName: "",
  venueAddress: "",
  eventTime: "",
  hostContact: "Hosted with love by Madhavi and family",

  // Media limits
  maxSupabaseVideoMB: 500,
  maxDriveResumableVideoMB: 500,
  maxPhotoMB: 25,
  maxPhotoCount: 10,
  maxAppsScriptFileMB: 30
};
