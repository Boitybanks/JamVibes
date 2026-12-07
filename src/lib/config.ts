export const config = {
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL as string,
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY as string,
  spotifyClientId: import.meta.env.VITE_SPOTIFY_CLIENT_ID as string,
  spotifyRedirectUri:
    (import.meta.env.VITE_SPOTIFY_REDIRECT_URI as string) || `${window.location.origin}/callback`,
};

export const missingConfig = Object.entries(config)
  .filter(([, v]) => !v)
  .map(([k]) => k);
