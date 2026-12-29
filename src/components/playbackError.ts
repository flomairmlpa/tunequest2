export type PlaybackError =
  | "not_registered"
  | "premium_required"
  | "login_expired"
  | "device_not_found"
  | "autoplay_blocked"
  | "track_unavailable"
  | "network"
  | "unknown";

export const playbackErrorMessages: Record<PlaybackError, string> = {
  not_registered:
    "This Spotify account is not enabled for TuneQuest. Ask the person who runs this app to add your Spotify email in the Spotify developer dashboard.",
  premium_required: "Spotify Premium is required to play songs.",
  login_expired: "Your Spotify login has expired. Please log in again.",
  device_not_found: "The connection to the Spotify player was lost.",
  autoplay_blocked: "Your browser blocked the sound. Tap to start the song.",
  track_unavailable: "Spotify could not play this song.",
  network: "Could not reach Spotify. Check your internet connection.",
  unknown: "Spotify could not start this song.",
};

/** Maps a failed response of the Spotify play endpoint to a reason we can explain. */
export const classifyPlaybackError = (
  status: number,
  body: string
): PlaybackError => {
  if (status === 401) return "login_expired";
  if (status === 404) return "device_not_found";
  if (status === 403) {
    if (/PREMIUM_REQUIRED|premium/i.test(body)) return "premium_required";
    if (/not be registered|not registered/i.test(body)) return "not_registered";
  }
  return "unknown";
};
