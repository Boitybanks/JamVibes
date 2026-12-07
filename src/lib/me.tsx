import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ensureSession, getProfile, saveProfile, type Profile } from './supabase';
import { getLikedSongs, getMe, hasSpotify, spotifyLogout, type Me } from './spotify';
import { supabase } from './supabase';

type Ctx = {
  ready: boolean;
  error: string | null;
  profile: Profile | null;
  spotify: Me | null;
  user: { id: string; name: string } | null;
  setName: (name: string) => Promise<void>;
  connectSpotifyProfile: () => Promise<void>;
  logout: () => Promise<void>;
};

const MeContext = createContext<Ctx | null>(null);

/** Copies liked songs into user_tracks so the music twin match can compare libraries. */
const syncLikedSongs = async (userId: string) => {
  const liked = await getLikedSongs(50);
  if (!liked.length) return;
  await supabase.from('user_tracks').upsert(
    liked.map((t) => ({ user_id: userId, track_key: `spotify:${t.id}`, title: t.title, artist: t.artist })),
    { onConflict: 'user_id,track_key', ignoreDuplicates: true },
  );
};

export const MeProvider = ({ children }: { children: ReactNode }) => {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [spotify, setSpotify] = useState<Me | null>(null);

  const connectSpotifyProfile = useCallback(async () => {
    if (!hasSpotify()) return;
    const sp = await getMe();
    setSpotify(sp);
    const p = await saveProfile({ display_name: sp.display_name || 'Listener', spotify_id: sp.id, avatar_url: sp.images?.[0]?.url ?? null });
    setProfile(p);
    syncLikedSongs(p.id).catch(() => undefined);
  }, []);

  useEffect(() => {
    (async () => {
      try {
        await ensureSession();
        setProfile(await getProfile());
        if (hasSpotify()) await connectSpotifyProfile().catch((e) => setError(e.message));
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Something went wrong');
      } finally {
        setReady(true);
      }
    })();
  }, [connectSpotifyProfile]);

  const setName = async (name: string) => setProfile(await saveProfile({ display_name: name }));

  const logout = async () => {
    spotifyLogout();
    await supabase.auth.signOut();
    setProfile(null);
    setSpotify(null);
    window.location.href = '/';
  };

  const user = useMemo(() => (profile ? { id: profile.id, name: profile.display_name } : null), [profile]);
  return (
    <MeContext.Provider value={{ ready, error, profile, spotify, user, setName, connectSpotifyProfile, logout }}>
      {children}
    </MeContext.Provider>
  );
};

export const useMe = () => {
  const c = useContext(MeContext);
  if (!c) throw new Error('useMe must be inside MeProvider');
  return c;
};
