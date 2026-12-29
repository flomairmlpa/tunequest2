// Remembers a card that was scanned before logging in, so it can be played afterwards.
const KEY = "tunequest_pending_scan";
const MAX_AGE_MS = 10 * 60 * 1000;

export const savePendingScan = (trackId: string) =>
  localStorage.setItem(KEY, JSON.stringify({ trackId, at: Date.now() }));

export const clearPendingScan = () => localStorage.removeItem(KEY);

export const getPendingScan = (): string | null => {
  try {
    const { trackId, at } = JSON.parse(localStorage.getItem(KEY) ?? "null") ?? {};
    return trackId && Date.now() - at < MAX_AGE_MS ? trackId : null;
  } catch {
    return null;
  }
};
