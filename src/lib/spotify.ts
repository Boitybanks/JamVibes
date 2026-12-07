import { config } from './config';
import type { Track } from './types';

// Spotify login uses PKCE, so no client secret ever lives in the browser.
// Docs: https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow
const SCOPES = [
  'streaming', // Web Playback SDK (Premium only)
  'user-read-email',
  'user-read-private',
  'user-library-read',
  'playlist-read-private',
  'user-read-recently-played',
  'user-read-playback-state',
  'user-modify-playback-state',
].join(' ');

const KEY = 'jv.spotify';
type Tokens = { access: string; refresh: string; expires: number };

const b64url = (bytes: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

export const startSpotifyLogin = async () => {
  const verifier = b64url(crypto.getRandomValues(new Uint8Array(64)).buffer);
  const challenge = b64url(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  sessionStorage.setItem('jv.verifier', verifier);
  const params = new URLSearchParams({
    client_id: config.spotifyClientId,
    response_type: 'code',
    redirect_uri: config.spotifyRedirectUri,
    code_challenge_method: 'S256',
    code_challenge: challenge,
    scope: SCOPES,
  });
  window.location.href = `https://accounts.spotify.com/authorize?${params}`;
};

const saveTokens = (json: { access_token: string; refresh_token?: string; expires_in: number }) => {
  const prev = loadTokens();
  const t: Tokens = {
    access: json.access_token,
    refresh: json.refresh_token ?? prev?.refresh ?? '',
    expires: Date.now() + (json.expires_in - 60) * 1000,
  };
  localStorage.setItem(KEY, JSON.stringify(t));
  return t;
};

const loadTokens = (): Tokens | null => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    return null;
  }
};

const tokenRequest = async (body: Record<string, string>) => {
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: config.spotifyClientId, ...body }),
  });
  if (!res.ok) throw new Error(`Spotify login failed (${res.status})`);
  return saveTokens(await res.json());
};

export const finishSpotifyLogin = async (code: string) => {
  const verifier = sessionStorage.getItem('jv.verifier');
  if (!verifier) throw new Error('Login expired. Please try again.');
  await tokenRequest({
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.spotifyRedirectUri,
    code_verifier: verifier,
  });
  sessionStorage.removeItem('jv.verifier');
};

export const hasSpotify = () => !!loadTokens();
export const spotifyLogout = () => localStorage.removeItem(KEY);

export const getAccessToken = async () => {
  const t = loadTokens();
  if (!t) throw new Error('Not connected to Spotify');
  if (Date.now() < t.expires) return t.access;
  return (await tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refresh })).access;
};

export class SpotifyError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const api = async <T,>(path: string, init: RequestInit = {}): Promise<T> => {
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${await getAccessToken()}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (res.status === 204) return undefined as T;
  if (!res.ok) {
    const msg =
      res.status === 403
        ? 'Spotify said no. In development mode only the 5 people on the app allowlist can use it.'
        : `Spotify error ${res.status}`;
    throw new SpotifyError(res.status, msg);
  }
  const text = await res.text();
  return (text ? JSON.parse(text) : undefined) as T;
};

/* ---------- data ---------- */

type SpTrack = {
  id: string;
  name: string;
  duration_ms: number;
  artists: { name: string }[];
  album: { images: { url: string; width: number }[] };
  external_urls: { spotify: string };
};

export const toTrack = (t: SpTrack): Track => ({
  source: 'spotify',
  id: t.id,
  title: t.name,
  artist: t.artists.map((a) => a.name).join(', '),
  artUrl: [...(t.album?.images ?? [])].sort((a, b) => a.width - b.width).find((i) => i.width >= 200)?.url ?? t.album?.images?.[0]?.url,
  durationMs: t.duration_ms,
  spotifyUrl: t.external_urls?.spotify,
});

export type Me = { id: string; display_name: string; product: string; images?: { url: string }[] };
export const getMe = () => api<Me>('/me');

export const getLikedSongs = async (limit = 50) => {
  const r = await api<{ items: { track: SpTrack }[] }>(`/me/tracks?limit=${limit}`);
  return r.items.filter((i) => i.track).map((i) => toTrack(i.track));
};

export const getRecentlyPlayed = async () => {
  const r = await api<{ items: { track: SpTrack }[] }>('/me/player/recently-played?limit=20');
  const seen = new Set<string>();
  return r.items
    .map((i) => toTrack(i.track))
    .filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
};

export type Playlist = { id: string; name: string; images?: { url: string }[]; external_urls: { spotify: string } };
export const getPlaylists = async () => (await api<{ items: Playlist[] }>('/me/playlists?limit=20')).items;

export const getTrack = async (id: string) => toTrack(await api<SpTrack>(`/tracks/${id}`));

/* ---------- playback (Web Playback SDK, Premium only) ---------- */

declare global {
  interface Window {
    onSpotifyWebPlaybackSDKReady?: () => void;
    Spotify?: { Player: new (opts: object) => SpotifyPlayer };
  }
}

export type PlayerState = { paused: boolean; position: number; duration: number; track_window: { current_track: { id: string } } };
export type SpotifyPlayer = {
  connect: () => Promise<boolean>;
  disconnect: () => void;
  addListener: (ev: string, cb: (arg: never) => void) => void;
  togglePlay: () => Promise<void>;
  getCurrentState: () => Promise<PlayerState | null>;
  activateElement?: () => Promise<void>;
};

let sdkLoading: Promise<void> | null = null;
const loadSdk = () =>
  (sdkLoading ??= new Promise<void>((resolve) => {
    if (window.Spotify) return resolve();
    window.onSpotifyWebPlaybackSDKReady = () => resolve();
    const s = document.createElement('script');
    s.src = 'https://sdk.scdn.co/spotify-player.js';
    document.body.appendChild(s);
  }));

export const createPlayer = async (onState: (s: PlayerState | null) => void, onError: (msg: string) => void) => {
  await loadSdk();
  const player = new window.Spotify!.Player({
    name: 'JamVibes',
    getOAuthToken: (cb: (t: string) => void) => getAccessToken().then(cb),
    volume: 0.8,
  });
  const deviceId = new Promise<string>((resolve) => {
    player.addListener('ready', ({ device_id }: { device_id: string }) => resolve(device_id));
  });
  player.addListener('player_state_changed', onState);
  player.addListener('account_error', () => onError('Playing inside JamVibes needs Spotify Premium. You can still chat, or use Play on Spotify.'));
  player.addListener('authentication_error', () => onError('Spotify login expired. Please log in again.'));
  player.addListener('initialization_error', () => onError('This browser cannot play Spotify here. Try Chrome or use Play on Spotify.'));
  await player.connect();
  return { player, deviceId };
};

export const playOnDevice = (deviceId: string, trackId: string, positionMs = 0) =>
  api<void>(`/me/player/play?device_id=${deviceId}`, {
    method: 'PUT',
    body: JSON.stringify({ uris: [`spotify:track:${trackId}`], position_ms: positionMs }),
  });

export const setRepeat = (deviceId: string, on: boolean) =>
  api<void>(`/me/player/repeat?state=${on ? 'track' : 'off'}&device_id=${deviceId}`, { method: 'PUT' });
