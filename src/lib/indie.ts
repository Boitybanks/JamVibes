import { supabase } from './supabase';
import { getTrack, hasSpotify } from './spotify';
import type { LyricLine, Track } from './types';

type Row = { id: string; title: string; artist_name: string; audio_path: string; cover_path: string | null; lyrics: LyricLine[] };

const publicUrl = (path: string) => supabase.storage.from('indie').getPublicUrl(path).data.publicUrl;

const toTrack = (r: Row): Track => ({
  source: 'indie',
  id: r.id,
  title: r.title,
  artist: r.artist_name,
  artUrl: r.cover_path ? publicUrl(r.cover_path) : undefined,
  audioUrl: publicUrl(r.audio_path),
  lyrics: r.lyrics ?? [],
});

export const getIndieTrack = async (id: string) => {
  const { data, error } = await supabase.from('indie_tracks').select('*').eq('id', id).single();
  if (error) throw error;
  return toTrack(data as Row);
};

export const listIndieTracks = async (limit = 30) => {
  const { data } = await supabase.from('indie_tracks').select('*').order('created_at', { ascending: false }).limit(limit);
  return (data ?? []).map((r) => toTrack(r as Row));
};

export const uploadIndieTrack = async (input: {
  userId: string;
  title: string;
  artist: string;
  audio: File;
  cover: File | null;
  lyrics: LyricLine[];
}) => {
  const stamp = crypto.randomUUID();
  const clean = (n: string) => n.replace(/[^\w.-]+/g, '_');
  const audioPath = `${input.userId}/${stamp}-${clean(input.audio.name)}`;
  const up = await supabase.storage.from('indie').upload(audioPath, input.audio, { contentType: input.audio.type });
  if (up.error) throw up.error;
  let coverPath: string | null = null;
  if (input.cover) {
    coverPath = `${input.userId}/${stamp}-${clean(input.cover.name)}`;
    const c = await supabase.storage.from('indie').upload(coverPath, input.cover, { contentType: input.cover.type });
    if (c.error) throw c.error;
  }
  const { data, error } = await supabase
    .from('indie_tracks')
    .insert({ title: input.title, artist_name: input.artist, audio_path: audioPath, cover_path: coverPath, lyrics: input.lyrics, rights_confirmed: true })
    .select()
    .single();
  if (error) throw error;
  return toTrack(data as Row);
};

export const loadTrack = async (source: string, id: string): Promise<Track> => {
  if (source === 'indie') return getIndieTrack(id);
  if (hasSpotify()) return getTrack(id);
  // Not logged in to Spotify: get the basics from Spotify's public oEmbed. The room then uses Spotify's own player.
  try {
    const r = await fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/track/${id}`);
    const o = (await r.json()) as { title?: string; thumbnail_url?: string };
    return { source: 'spotify', id, title: o.title ?? 'Spotify song', artist: '', artUrl: o.thumbnail_url, spotifyUrl: `https://open.spotify.com/track/${id}` };
  } catch {
    return { source: 'spotify', id, title: 'Spotify song', artist: '', spotifyUrl: `https://open.spotify.com/track/${id}` };
  }
};
