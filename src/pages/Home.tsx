import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Nav } from '../components/Nav';
import { SpotifyMark } from '../components/SpotifyMark';
import { TrackCard, TrackRow } from '../components/TrackRow';
import { listIndieTracks } from '../lib/indie';
import { useMe } from '../lib/me';
import { getLikedSongs, getPlaylists, getRecentlyPlayed, hasSpotify, startSpotifyLogin, type Playlist } from '../lib/spotify';
import type { Track } from '../lib/types';
import { useLobby } from '../lib/useRoom';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
};

export const Home = () => {
  const { profile, logout } = useMe();
  const live = useLobby();
  const [liked, setLiked] = useState<Track[]>([]);
  const [recent, setRecent] = useState<Track[]>([]);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [indie, setIndie] = useState<Track[]>([]);
  const [spError, setSpError] = useState<string | null>(null);
  const connected = hasSpotify();

  useEffect(() => {
    listIndieTracks().then(setIndie);
    if (!connected) return;
    getLikedSongs(30).then(setLiked).catch((e) => setSpError(e.message));
    getRecentlyPlayed().then(setRecent).catch(() => undefined);
    getPlaylists().then(setPlaylists).catch(() => undefined);
  }, [connected]);

  return (
    <div className="page with-nav">
      <header className="home-head">
        <div>
          <p className="muted small">{greeting()}, {profile?.display_name}</p>
          <h1>What's the mood?</h1>
        </div>
        <button className="avatar-btn" onClick={logout} title="Log out" aria-label="Log out">
          {profile?.avatar_url ? <img src={profile.avatar_url} alt="" /> : profile?.display_name?.[0]}
        </button>
      </header>

      <section>
        <h2>Rooms buzzing now</h2>
        {live.length === 0 ? (
          <p className="muted small">No rooms open right now. Play a song and start one.</p>
        ) : (
          <div className="h-scroll">
            {live.map((r) => (
              <TrackCard key={r.room} track={{ source: r.source, id: r.id, title: r.title, artist: r.artist, artUrl: r.art ?? undefined }} badge={`LIVE · ${r.count}`} />
            ))}
          </div>
        )}
      </section>

      <Link to="/twin" className="twin-teaser">
        <span className="twin-icon" aria-hidden="true">♥</span>
        <span>
          <strong>Find your music twin</strong>
          <span className="muted small"> The person whose songs match yours the most</span>
        </span>
      </Link>

      {!connected && (
        <div className="card connect">
          <p>Connect Spotify to see your liked songs here.</p>
          <button className="btn" onClick={startSpotifyLogin}>Log in with Spotify</button>
        </div>
      )}
      {spError && <p className="error small">{spError}</p>}

      {recent.length > 0 && (
        <section>
          <h2 className="with-mark">Jump back in <SpotifyMark icon /></h2>
          <div className="h-scroll">
            {recent.slice(0, 10).map((t) => <TrackCard key={t.id} track={t} />)}
          </div>
        </section>
      )}

      {liked.length > 0 && (
        <section>
          <h2 className="with-mark">Your liked songs <SpotifyMark icon /></h2>
          {liked.map((t) => <TrackRow key={t.id} track={t} />)}
        </section>
      )}

      {playlists.length > 0 && (
        <section>
          <h2 className="with-mark">Your playlists <SpotifyMark icon /></h2>
          <div className="h-scroll">
            {playlists.map((p) => (
              <a key={p.id} className="track-card" href={p.external_urls.spotify} target="_blank" rel="noreferrer">
                {p.images?.[0] ? <img className="art-lg" src={p.images[0].url} alt="" loading="lazy" /> : <div className="art-lg art-letter">{p.name[0]}</div>}
                <span className="t" title={p.name}>{p.name}</span>
                <span className="a">OPEN SPOTIFY</span>
              </a>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2>New from JamVibes artists</h2>
        {indie.length === 0 ? (
          <p className="muted small">No artist songs yet. <Link to="/artists">Be the first to upload.</Link></p>
        ) : (
          indie.map((t) => <TrackRow key={t.id} track={t} right="Lyrics" />)
        )}
      </section>
      <Nav />
    </div>
  );
};
