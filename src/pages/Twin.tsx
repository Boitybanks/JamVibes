import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Nav } from '../components/Nav';
import { SpotifyMark } from '../components/SpotifyMark';
import { supabase } from '../lib/supabase';
import { useMe } from '../lib/me';

type Match = { user_id: string; display_name: string; avatar_url: string | null; shared: number; score: number; shared_songs: { key: string; title: string; artist: string }[] | null };

const songPath = (key: string) => {
  const [source, id] = key.split(':');
  return `/room/${source}/${id}`;
};

export const Twin = () => {
  const { profile } = useMe();
  const [matches, setMatches] = useState<Match[] | null>(null);

  useEffect(() => {
    supabase.rpc('twin_matches').then(({ data }) => setMatches((data ?? []) as Match[]));
  }, []);

  const best = matches?.[0];
  return (
    <div className="page with-nav">
      <h1>Your music twin</h1>
      {matches === null && <p className="muted">Comparing your songs…</p>}
      {matches?.length === 0 && (
        <div className="card">
          <p>No twin yet. Your twin appears when someone else loves the same songs as you.</p>
          <p className="muted small">Tip: log in with Spotify so we can compare your liked songs.</p>
        </div>
      )}
      {best && (
        <div className="twin-card">
          <div className="pair">
            <div className="bubble-av">{profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : profile?.display_name[0]}</div>
            <div className="bubble-av two">{best.avatar_url ? <img src={best.avatar_url} alt="" /> : best.display_name[0]}</div>
          </div>
          <p className="score">{Math.round(best.score * 100)}%</p>
          <p className="strong">You and {best.display_name}</p>
          <p className="muted small">You both love {best.shared} of the same songs.</p>
          {best.shared_songs?.[0] && (
            <Link className="btn" to={songPath(best.shared_songs[0].key)}>
              Listen together
            </Link>
          )}
        </div>
      )}
      {best?.shared_songs && (
        <section>
          <h2 className="with-mark">Songs you both love {best.shared_songs.some((s) => s.key.startsWith('spotify:')) && <SpotifyMark icon />}</h2>
          {best.shared_songs.map((s) => (
            <Link key={s.key} className="track-row" to={songPath(s.key)}>
              <div className="art art-letter">{s.title[0]}</div>
              <div className="track-meta">
                <span className="t">{s.title}</span>
                <span className="a">{s.artist}</span>
              </div>
            </Link>
          ))}
        </section>
      )}
      {matches && matches.length > 1 && (
        <p className="muted small">
          Other close matches: {matches.slice(1).map((m) => `${m.display_name} (${Math.round(m.score * 100)}%)`).join(', ')}
        </p>
      )}
      <Nav />
    </div>
  );
};
