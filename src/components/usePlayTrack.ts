import { useCallback, useEffect, useRef } from "react";
import { usePlayerDevice, useSpotifyPlayer } from "react-spotify-web-playback-sdk";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { spotifyFetch } from "@/auth/spotifyFetch";
import { classifyPlaybackError } from "./playbackError";
import { failedPlaybackAtom, randomStartAtom } from "./state";

// Shared, because the playlist and timeline modes are mounted at the same time
let lastTrackId = "";

/** Plays a track on the TuneQuest device, optionally starting somewhere in the first minute. */
export const usePlayTrack = (token: string) => {
  const player = useSpotifyPlayer();
  const device = usePlayerDevice();
  const randomStart = useRecoilValue(randomStartAtom);
  const setFailed = useSetRecoilState(failedPlaybackAtom);
  const latestRequest = useRef(0);

  useEffect(() => {
    if (!player) return;
    const onAutoplayFailed = () =>
      setFailed({ error: "autoplay_blocked", trackId: lastTrackId });
    const onPlaybackError = () =>
      setFailed({ error: "track_unavailable", trackId: lastTrackId });
    player.addListener("autoplay_failed", onAutoplayFailed);
    player.addListener("playback_error", onPlaybackError);
    return () => {
      // The type definitions lack this event for removeListener
      player.removeListener("autoplay_failed" as "not_ready", onAutoplayFailed);
      player.removeListener("playback_error", onPlaybackError);
    };
  }, [player, setFailed]);

  // Don't carry an old message over to another page
  useEffect(() => () => setFailed(null), [setFailed]);

  return useCallback(
    async (trackId: string) => {
      if (!device) return;
      const request = ++latestRequest.current;
      lastTrackId = trackId;
      setFailed(null);
      const position = randomStart ? Math.floor(Math.random() * 60000) : 0;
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
        if (request !== latestRequest.current) return;
        setFailed({ error: classifyPlaybackError(response.status, body), trackId });
      } catch (error) {
        console.error("Failed to play track:", error);
        if (request !== latestRequest.current) return;
        setFailed({ error: "network", trackId });
      }
    },
    [device, randomStart, setFailed, token]
  );
};
