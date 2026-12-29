import { onTokenExpiry } from "./refreshSpotifyToken";

/**
 * Calls the Spotify Web API with the most recent access token. If the token has
 * expired it is refreshed once and the request is repeated.
 */
export async function spotifyFetch(
  url: string,
  fallbackToken: string,
  init: RequestInit = {}
): Promise<Response> {
  const send = (token: string) =>
    fetch(url, {
      ...init,
      headers: { ...init.headers, Authorization: `Bearer ${token}` },
    });

  const response = await send(
    localStorage.getItem("spotify_access_token") ?? fallbackToken
  );
  if (response.status !== 401) return response;

  const newToken = await onTokenExpiry();
  return newToken ? send(newToken) : response;
}
