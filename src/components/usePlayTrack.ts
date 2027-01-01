import { useCallback, useEffect } from "react";
import { usePlayerDevice, useSpotifyPlayer } from "react-spotify-web-playback-sdk";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { spotifyFetch } from "@/auth/spotifyFetch";
import { classifyPlaybackError } from "./playbackError";
import { failedPlaybackAtom, randomStartAtom } from "./state";

const AUTO_RETRY_MS = 1000;

// The song requested last. Shared, because the playlist and timeline modes are mounted
// at the same time and both listen to the same player.
type PlayRequest = { trackId: string; send: () => void; retried: boolean };
let current: PlayRequest | null = null;
let retryTimer: ReturnType<typeof setTimeout> | undefined;

export const cancelAutoRetry = () => {
  clearTimeout(retryTimer);
  retryTimer = undefined;
};

/**
 * Requests the last song again, has to be called from a tap. A plain resume is not
 * enough after an error, the song has to be loaded again.
 */
export const retryLastTrack = async (player: Spotify.Player) => {
  cancelAutoRetry();
  await player.activateElement().catch(() => {});
  current?.send();
};

/** Plays a track on the TuneQuest device, optionally starting somewhere in the first minute. */
export const usePlayTrack = (token: string) => {
  const player = useSpotifyPlayer();
  const device = usePlayerDevice();
  const randomStart = useRecoilValue(randomStartAtom);
  const setFailed = useSetRecoilState(failedPlaybackAtom);

  useEffect(() => {
    if (!player) return;
    const onAutoplayFailed = () =>
      setFailed({ error: "autoplay_blocked", trackId: current?.trackId ?? "" });
    const onPlaybackError = (error: { message: string }) => {
      console.error("Spotify playback error:", error?.message);
      // One problem can be reported several times, wait for the running retry
      if (!current || retryTimer) return;
      // Often only a hiccup while loading, so try once more before showing an error
      if (!current.retried) {
        current.retried = true;
        const { send } = current;
        retryTimer = setTimeout(() => {
          retryTimer = undefined;
          send();
        }, AUTO_RETRY_MS);
        return;
      }
      setFailed({ error: "track_unavailable", trackId: current.trackId });
    };
    player.addListener("autoplay_failed", onAutoplayFailed);
    player.addListener("playback_error", onPlaybackError);
    return () => {
      // The type definitions lack this event for removeListener
      player.removeListener("autoplay_failed" as "not_ready", onAutoplayFailed);
      player.removeListener("playback_error", onPlaybackError);
    };
  }, [player, setFailed]);

  // Don't carry an old message or retry over to another page
  useEffect(
    () => () => {
      cancelAutoRetry();
      setFailed(null);
    },
    [setFailed]
  );

  return useCallback(
    (trackId: string) => {
      if (!device) return;
      cancelAutoRetry();
      const position = randomStart ? Math.floor(Math.random() * 60000) : 0;

      const send = async () => {
        setFailed(null);
        try {
          const response = await spotifyFetch(
            `https://api.spotify.com/v1/me/player/play?device_id=${device.device_id}`,
            token,
            {
              method: "PUT",
              body: JSON.stringify({
                uris: [`spotify:track:${trackId}`],
                position_ms: position,
              }),
              headers: { "Content-Type": "application/json" },
            }
          );
          if (response.ok) return;
          const body = await response.text().catch(() => "");
          console.error("Failed to play track:", response.status, body);
          // Ignore the outcome if another song was requested in the meantime
          if (current !== request) return;
          setFailed({ error: classifyPlaybackError(response.status, body), trackId });
        } catch (error) {
          console.error("Failed to play track:", error);
          if (current !== request) return;
          setFailed({ error: "network", trackId });
        }
      };

      const request: PlayRequest = { trackId, send, retried: false };
      current = request;
      return send();
    },
    [device, randomStart, setFailed, token]
  );
};
