// All settings in one place. Every value can be changed with an environment variable
// (in GitHub: Settings > Secrets and variables > Actions).
const env = process.env;
const int = (v, d) => (v === undefined || v === '' ? d : parseInt(v, 10));
const num = (v, d) => (v === undefined || v === '' ? d : parseFloat(v));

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
    maxOutputTokens: int(e.GEMINI_MAX_OUTPUT, 16000),
    rpm: int(e.GEMINI_RPM_TARGET, 9), // Google allows 15; calls START at this pace, and calls still running add to Google's count when they finish, so we stay well below
    tpm: int(e.GEMINI_TPM, 250000),
    tpmUse: num(e.GEMINI_TPM_USE, 0.7), // share of Google's 250,000 tokens a minute that our own estimate may use; the rest is safety margin
    rpd: int(e.GEMINI_RPD, 500),
    dailyCap: int(e.GEMINI_DAILY_CAP, 450), // headroom for retries; failed calls may count too
    concurrency: int(e.INGEST_CONCURRENCY, 3), // files in progress at once (each one is a call that may still be running when the next minute starts)
    maxTries: int(e.INGEST_MAX_TRIES, 3),

    // --- How files are cut ---
    wholeFileMaxPages: int(e.WHOLE_FILE_MAX_PAGES, 150),
    windowPages: int(e.WINDOW_PAGES, 100),
    overlapPages: int(e.WINDOW_OVERLAP, 5),
    maxWindows: int(e.MAX_WINDOWS_PER_FILE, 12), // above this a file is marked "partial" and reported
    textWindowChars: int(e.TEXT_WINDOW_CHARS, 120000),
    textOverlapChars: int(e.TEXT_OVERLAP_CHARS, 1500),
    maxRowsPerSheet: int(e.MAX_ROWS_PER_SHEET, 5000),
    inlineMaxBytes: int(e.INLINE_MAX_BYTES, 14 * 1024 * 1024),
    archiveDepth: int(e.ARCHIVE_DEPTH, 3),
    archiveMaxEntries: int(e.ARCHIVE_MAX_ENTRIES, 500),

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
    runBudgetMinutes: int(e.RUN_BUDGET_MINUTES, 150),
  };
}
