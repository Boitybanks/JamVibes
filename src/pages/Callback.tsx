import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { finishSpotifyLogin } from '../lib/spotify';
import { useMe } from '../lib/me';

export const Callback = () => {
  const nav = useNavigate();
  const { connectSpotifyProfile } = useMe();
  const [error, setError] = useState<string | null>(null);
  const once = useRef(false);

  useEffect(() => {
    if (once.current) return;
    once.current = true;
    const q = new URLSearchParams(window.location.search);
    const code = q.get('code');
    if (!code) {
      setError(q.get('error') === 'access_denied' ? 'You cancelled the Spotify login.' : 'Spotify login failed.');
      return;
    }
    finishSpotifyLogin(code)
      .then(connectSpotifyProfile)
      .then(() => nav('/', { replace: true }))
      .catch((e) => setError(e.message));
  }, [nav, connectSpotifyProfile]);

  return (
    <div className="page center-page">
      {error ? (
        <>
          <p className="error">{error}</p>
          <a className="btn" href="/">Try again</a>
        </>
      ) : (
        <p className="muted">Connecting your Spotify…</p>
      )}
    </div>
  );
};
