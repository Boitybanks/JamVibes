export type Source = 'spotify' | 'indie';

export type Track = {
  source: Source;
  id: string;
  title: string;
  artist: string;
  artUrl?: string;
  durationMs?: number;
  spotifyUrl?: string;
  audioUrl?: string;
  lyrics?: LyricLine[];
};

export type LyricLine = { ms: number; text: string };

export type ChatMessage = {
  id: string;
  room_id: string;
  user_id: string;
  display_name: string;
  text: string;
  quote: string | null;
  quote_ms: number | null;
  tag: string | null;
  created_at: string;
};

export const roomId = (t: Pick<Track, 'source' | 'id'>) => `${t.source}:${t.id}`;
export const trackPath = (t: Pick<Track, 'source' | 'id'>) => `/room/${t.source}/${t.id}`;
