import { createClient, type Session } from '@supabase/supabase-js';
import { config } from './config';

export const supabase = createClient(config.supabaseUrl || 'http://localhost', config.supabaseAnonKey || 'missing');

export type Profile = { id: string; display_name: string; spotify_id: string | null; avatar_url: string | null };

/**
 * Every visitor gets a Supabase identity (anonymous sign-in) so they can chat,
 * even without Spotify. Their Spotify name and photo are copied onto the profile.
 */
export const ensureSession = async (): Promise<Session> => {
  const { data } = await supabase.auth.getSession();
  if (data.session) return data.session;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error || !anon.session) throw error ?? new Error('Could not start a session');
  return anon.session;
};

export const getProfile = async (): Promise<Profile | null> => {
  const session = await ensureSession();
  const { data } = await supabase.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
  return data;
};

export const saveProfile = async (p: Partial<Omit<Profile, 'id'>>) => {
  const session = await ensureSession();
  const { data, error } = await supabase
    .from('profiles')
    .upsert({ id: session.user.id, ...p })
    .select()
    .single();
  if (error) throw error;
  return data as Profile;
};
