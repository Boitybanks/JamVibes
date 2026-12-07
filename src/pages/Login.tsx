import { useState, type FormEvent } from 'react';
import { startSpotifyLogin } from '../lib/spotify';
import { useMe } from '../lib/me';

export const Login = () => {
  const { setName, error } = useMe();
  const [name, setNameInput] = useState('');
  const [busy, setBusy] = useState(false);

  const guest = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    await setName(name.trim()).finally(() => setBusy(false));
  };

  return (
    <div className="login">
      <div className="login-glow" aria-hidden="true" />
      <div className="login-top">
        <div className="logo-bars" aria-hidden="true">
          <i style={{ height: 20 }} /><i style={{ height: 40 }} /><i style={{ height: 28 }} /><i style={{ height: 48 }} /><i style={{ height: 16 }} />
        </div>
        <h1>JamVibes</h1>
        <p className="tagline">Never listen alone. Press play and feel the room.</p>
      </div>
      <div className="login-actions">
        <button className="btn" onClick={startSpotifyLogin}>
          Log in with Spotify
        </button>
        <p className="muted small center">See your liked songs and play them here (Spotify Premium needed to play inside JamVibes).</p>
        <div className="or"><span>or</span></div>
        <form onSubmit={guest} className="guest">
          <label htmlFor="name" className="sr-only">Your name</label>
          <input id="name" value={name} maxLength={30} onChange={(e) => setNameInput(e.target.value)} placeholder="Pick a name to listen to indie artists" />
          <button className="btn btn-ghost" disabled={busy}>Continue</button>
        </form>
        {error && <p className="error small">{error}</p>}
      </div>
    </div>
  );
};
