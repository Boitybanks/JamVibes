import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { LyricsStrip } from '../components/LyricsStrip';
import { PlayOnSpotify } from '../components/SpotifyMark';
import { Visualizer } from '../components/Visualizer';
import { getIndieTrack } from '../lib/indie';
import { supabase } from '../lib/supabase';
import { fmt } from '../lib/time';
import type { ChatMessage, Track } from '../lib/types';

/**
 * Public page for a shared or dedicated lyric. Works without an account:
 * indie songs play right here from the quoted moment; Spotify songs use
 * Spotify's own player and a link back to Spotify.
 */
export const Share = () => {
  const { messageId = '' } = useParams();
  const [msg, setMsg] = useState<ChatMessage | null>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pos, setPos] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    supabase
      .from('messages')
      .select('*')
      .eq('id', messageId)
      .single()
      .then(async ({ data, error: e }) => {
        if (e || !data) return setError('This link has expired or was removed.');
        const m = data as ChatMessage;
        setMsg(m);
        setPos(m.quote_ms ?? 0);
        const [source, id] = m.room_id.split(':');
        if (source === 'indie') setTrack(await getIndieTrack(id));
      });
  }, [messageId]);

  if (error) return <div className="page center-page"><p>{error}</p><Link className="btn" to="/">Open JamVibes</Link></div>;
  if (!msg) return <div className="page center-page muted">Loading…</div>;

  const [source, id] = msg.room_id.split(':');
  const playFrom = (el: HTMLAudioElement | null) => {
    if (!el) return;
    el.currentTime = (msg.quote_ms ?? 0) / 1000;
    el.play();
  };

  return (
    <div className="page share">
      <p className="muted small">{msg.tag ? `${msg.display_name} dedicated this to ${msg.tag}` : `${msg.display_name} shared a moment`}</p>
      {msg.quote && <blockquote className="big-quote">“{msg.quote}”</blockquote>}
      <p className="share-text">{msg.text}</p>
      {msg.quote_ms != null && <p className="muted small">From {fmt(msg.quote_ms)} in the song</p>}

      {source === 'indie' && track && (
        <div className="stage">
          <p className="strong">{track.title} · <span className="muted">{track.artist}</span></p>
          <Visualizer playing={playing} />
          <LyricsStrip lines={track.lyrics ?? []} positionMs={pos} onQuote={() => undefined} />
          <audio
            id="share-audio"
            src={track.audioUrl}
            controls
            onTimeUpdate={(e) => setPos(e.currentTarget.currentTime * 1000)}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
          />
          <button className="btn" onClick={() => playFrom(document.getElementById('share-audio') as HTMLAudioElement)}>
            Play this part
          </button>
        </div>
      )}

      {source === 'spotify' && (
        <div className="stage">
          <iframe
            title="Song on Spotify"
            src={`https://open.spotify.com/embed/track/${id}?theme=0`}
            height="152"
            allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
            loading="lazy"
          />
          <PlayOnSpotify url={`https://open.spotify.com/track/${id}`} />
          <p className="muted small">Skip to {fmt(msg.quote_ms ?? 0)} to hear the exact part.</p>
        </div>
      )}

      <Link className="btn btn-ghost" to={`/room/${source}/${id}?t=${msg.quote_ms ?? 0}`}>
        Join the live room on JamVibes
      </Link>
    </div>
  );
};
