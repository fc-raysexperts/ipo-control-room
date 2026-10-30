// All settings in one place. Every value can be changed with an environment variable
// (in GitHub: Settings > Secrets and variables > Actions).
const env = process.env;
// A setting that is empty, not a number, or outside its sensible range falls back to the built-in value
// (a typo such as "ten" in a GitHub variable must not switch a safety limit off).
const int = (v, d, min = -Infinity, max = Infinity) => {
  const n = v === undefined || v === '' ? NaN : parseInt(v, 10);
  return Number.isFinite(n) && n >= min && n <= max ? n : d;
};
const num = (v, d, min = -Infinity, max = Infinity) => {
  const n = v === undefined || v === '' ? NaN : parseFloat(v);
  return Number.isFinite(n) && n >= min && n <= max ? n : d;
};

function thinkingSetting(v) {
  const t = String(v || '').trim().toLowerCase();
  if (t === '') return 'low';
  return t === 'off' || t === 'none' ? '' : t;
}

export function loadConfig(e = env) {
  return {
    // --- Gemini (free tier numbers come from AI Studio > Rate limits for the chosen model) ---
    geminiKey: e.GEMINI_API_KEY || '',
    model: e.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    apiStyle: e.GEMINI_API_STYLE || 'interactions', // 'interactions' (per Google's current docs) or 'generateContent'
    apiBase: e.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com/v1beta',
    thinking: thinkingSetting(e.GEMINI_THINKING), // 'low' by default; write off to turn it off (an empty GitHub variable means "not set")
    maxOutputTokens: int(e.GEMINI_MAX_OUTPUT, 16000, 256),
    rpm: int(e.GEMINI_RPM_TARGET, 11, 1), // Google allows 15; calls START at this pace, and calls still running add to Google's count when they finish: 11 started + 4 running = at most 15 (13 seen in practice)
    tpm: int(e.GEMINI_TPM, 250000, 1000),
    tpmUse: num(e.GEMINI_TPM_USE, 0.8, 0.1, 1), // share of Google's 250,000 tokens a minute that our own estimate may use (200,000); our estimate runs about a third above Google's own count, so the real use is lower
    rpd: int(e.GEMINI_RPD, 500),
    dailyCap: int(e.GEMINI_DAILY_CAP, 475, 1), // Google allows 500; the 25 left over are headroom for retries; failed calls may count too. If Google says the quota is used, the run stops cleanly anyway
    concurrency: int(e.INGEST_CONCURRENCY, 4, 1), // files in progress at once (each one is a call that may still be running when the next minute starts); with 3 the run is limited by this number, not by Google
    maxTries: int(e.INGEST_MAX_TRIES, 3, 1),

    // --- How files are cut ---
    wholeFileMaxPages: int(e.WHOLE_FILE_MAX_PAGES, 150, 1),
    windowPages: int(e.WINDOW_PAGES, 100, 2),
    overlapPages: int(e.WINDOW_OVERLAP, 5, 0, 20),
    maxWindows: int(e.MAX_WINDOWS_PER_FILE, 12, 1), // above this a file is marked "partial" and reported
    textWindowChars: int(e.TEXT_WINDOW_CHARS, 120000, 5000),
    textOverlapChars: int(e.TEXT_OVERLAP_CHARS, 1500, 0, 4000),
    maxRowsPerSheet: int(e.MAX_ROWS_PER_SHEET, 5000, 1),
    inlineMaxBytes: int(e.INLINE_MAX_BYTES, 14 * 1024 * 1024, 1024 * 1024),
    archiveDepth: int(e.ARCHIVE_DEPTH, 3, 0),
    archiveMaxEntries: int(e.ARCHIVE_MAX_ENTRIES, 500, 1),

    // --- Google Drive ---
    driveClientId: e.GOOGLE_CLIENT_ID || '',
    driveClientSecret: e.GOOGLE_CLIENT_SECRET || '',
    driveRefreshToken: e.GOOGLE_REFRESH_TOKEN || '',
    rootFolderId: e.GDRIVE_ROOT_FOLDER_ID || '1K9FzjQ0L-t1CEMbS8ZCogdLBhSaSjvu4',
    driveApiBase: e.GOOGLE_API_BASE || 'https://www.googleapis.com',
    driveTokenUrl: e.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token',
    // Folders to leave out (regular expressions separated by |||). Empty = send everything.
    skipPaths: (e.SKIP_PATHS || '').split('|||').map((s) => s.trim()).filter(Boolean),

    // --- Store (Upstash Redis free tier); without these the worker uses a local file ---
    redisUrl: e.UPSTASH_REDIS_REST_URL || '',
    redisToken: e.UPSTASH_REDIS_REST_TOKEN || '',
    stateFile: e.INGEST_STATE_FILE || '.state/store.json',

    // --- Run limits ---
    runBudgetMinutes: int(e.RUN_BUDGET_MINUTES, 150, 1),

    // --- Scanned pages: the free OCR check (no Gemini calls) ---
    ocr: String(e.OCR_CHECK || '').trim().toLowerCase() !== 'off', // OCR_CHECK=off switches the check off
    ocrMinutes: int(e.OCR_MINUTES, 25, 1, 120), // time the check may use at the end of a run (it carries on at the next run)
    ocrDpi: int(e.OCR_DPI, 300, 100, 600), // sharpness a page is turned into a picture with
    // the OCR programs are installed by the job itself on GitHub; elsewhere only when OCR_INSTALL=1
    ocrInstall: e.OCR_INSTALL ? /^(1|true|yes|on)$/i.test(String(e.OCR_INSTALL).trim()) : e.GITHUB_ACTIONS === 'true',
  };
}
