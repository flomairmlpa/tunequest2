import { useEffect } from "react";
import { usePlaybackState } from "react-spotify-web-playback-sdk";
import { useRecoilState } from "recoil";
import { redirectToSpotifyLogin } from "@/auth";
import { savePendingScan } from "@/auth/pendingScan";
import { playbackErrorMessages } from "@/components/playbackError";
import { failedPlaybackAtom } from "@/components/state";
import { cancelAutoRetry, retryLastTrack } from "@/components/usePlayTrack";

/** Explains why a song did not start and offers the matching way out. */
export default function PlaybackNotice({ player }: { player: Spotify.Player }) {
  const [failed, setFailed] = useRecoilState(failedPlaybackAtom);
  const playbackState = usePlaybackState();

  // The player screen was left, e.g. to scan the next card
  useEffect(() => cancelAutoRetry, []);

  if (!failed) return null;
  const { error, trackId } = failed;
  // The song started after all, e.g. with the normal play button
  if (error === "autoplay_blocked" && playbackState?.paused === false) return null;

  const start = async () => {
    // Has to run directly in the tap, otherwise the browser keeps blocking the sound
    await player.activateElement().catch(() => {});
    await player.resume();
    setFailed(null);
  };

  const login = () => {
    if (window.location.pathname === "/scanner" && trackId) savePendingScan(trackId);
    localStorage.removeItem("spotify_access_token");
    localStorage.removeItem("spotify_refresh_token");
    redirectToSpotifyLogin({ chooseAccount: error !== "login_expired" });
  };

  const needsLogin =
    error === "login_expired" ||
    error === "not_registered" ||
    error === "premium_required";

  return (
    <div
      role="alert"
      className="mb-5 flex flex-col gap-3 rounded-2xl bg-neon-pink/15 p-4 text-center text-sm ring-1 ring-neon-pink/50 animate-fade-up"
    >
      <p>{playbackErrorMessages[error]}</p>
      {error === "autoplay_blocked" && (
        <button className="btn btn-primary w-full" onClick={start}>
          Start song
        </button>
      )}
      {needsLogin && (
        <button className="btn btn-ghost w-full" onClick={login}>
          {error === "login_expired" ? "Login with Spotify" : "Use another account"}
        </button>
      )}
      {(error === "track_unavailable" || error === "network" || error === "unknown") && (
        <button
          className="btn btn-primary w-full"
          onClick={() => retryLastTrack(player)}
        >
          Try again
        </button>
      )}
      {error === "device_not_found" && (
        <button
          className="btn btn-ghost w-full"
          onClick={() => window.location.reload()}
        >
          Reconnect
        </button>
      )}
      {trackId && error !== "autoplay_blocked" && (
        <a
          className="text-white/70 underline"
          href={`https://open.spotify.com/track/${trackId}`}
          target="_blank"
          rel="noreferrer"
        >
          Open in Spotify (shows the title)
        </a>
      )}
    </div>
  );
}
