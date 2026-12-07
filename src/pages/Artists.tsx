import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Nav } from '../components/Nav';
import { TrackRow } from '../components/TrackRow';
import { listIndieTracks, uploadIndieTrack } from '../lib/indie';
import { useMe } from '../lib/me';
import { parseLrc } from '../lib/time';
import { trackPath, type Track } from '../lib/types';

export const Artists = () => {
  const { user, profile } = useMe();
  const nav = useNavigate();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState(profile?.display_name ?? '');
  const [audio, setAudio] = useState<File | null>(null);
  const [cover, setCover] = useState<File | null>(null);
  const [lrc, setLrc] = useState('');
  const [rights, setRights] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listIndieTracks(50).then(setTracks);
  }, []);

  const lines = parseLrc(lrc);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!user || !audio || !title.trim() || !artist.trim()) return setError('Add a title, artist name and an audio file.');
    if (audio.size > 25 * 1024 * 1024) return setError('Audio must be under 25 MB.');
    if (!rights) return setError('Please confirm you own the rights to this song.');
    setBusy(true);
    try {
      const t = await uploadIndieTrack({ userId: user.id, title: title.trim(), artist: artist.trim(), audio, cover, lyrics: lines });
      nav(trackPath(t));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page with-nav">
      <h1>Artist corner</h1>
      <p className="muted">Share your music. Fans listen together, tell you how it feels, ask for new versions and offer to collab.</p>

      {!open ? (
        <button className="btn" onClick={() => setOpen(true)}>Upload a song</button>
      ) : (
        <form className="card upload" onSubmit={submit}>
          <label>Song title<input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} /></label>
          <label>Artist name<input value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={60} /></label>
          <label>Audio file (MP3, up to 25 MB)<input type="file" accept="audio/*" onChange={(e) => setAudio(e.target.files?.[0] ?? null)} /></label>
          <label>Cover image (optional)<input type="file" accept="image/*" onChange={(e) => setCover(e.target.files?.[0] ?? null)} /></label>
          <label>
            Lyrics with times (LRC format, optional)
            <textarea rows={6} value={lrc} onChange={(e) => setLrc(e.target.value)} placeholder={'[00:12.00] First line of your song\n[00:16.50] Second line'} />
            <span className="muted small">{lines.length} timed lines found</span>
          </label>
          <label className="check">
            <input type="checkbox" checked={rights} onChange={(e) => setRights(e.target.checked)} />
            <span>I wrote and own this song and its lyrics (or have permission), and I let JamVibes stream it and show its lyrics.</span>
          </label>
          {error && <p className="error small">{error}</p>}
          <div className="row">
            <button className="btn" disabled={busy}>{busy ? 'Uploading…' : 'Publish'}</button>
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}

      <section>
        <h2>Songs from JamVibes artists</h2>
        {tracks.length === 0 ? <p className="muted small">Nothing here yet.</p> : tracks.map((t) => <TrackRow key={t.id} track={t} />)}
      </section>
      <Nav />
    </div>
  );
};
