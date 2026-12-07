import { useState } from 'react';

/**
 * Spotify attribution, as required by Spotify's design guidelines whenever we
 * show Spotify songs, artwork or playback.
 * Put the OFFICIAL logo files (download: https://developer.spotify.com/documentation/design)
 * in public/brand/: spotify-logo-white.png (full logo) and spotify-icon-white.png (icon).
 * Never redraw or recolour them. Until the files are there, we show the word "Spotify".
 */
export const SpotifyMark = ({ icon = false, height = 22 }: { icon?: boolean; height?: number }) => {
  const [broken, setBroken] = useState(false);
  const src = icon ? '/brand/spotify-icon-white.png' : '/brand/spotify-logo-white.png';
  if (broken) return <span className="sp-fallback">Spotify</span>;
  return (
    <img
      src={src}
      alt="Spotify"
      onError={() => setBroken(true)}
      style={{ height: Math.max(height, icon ? 21 : 22), width: 'auto', padding: height / 2, margin: -height / 2 }}
    />
  );
};

/** "PLAY ON SPOTIFY" link-back button (wording fixed by Spotify's guidelines). */
export const PlayOnSpotify = ({ url, label = 'PLAY ON SPOTIFY' }: { url: string; label?: 'PLAY ON SPOTIFY' | 'OPEN SPOTIFY' | 'LISTEN ON SPOTIFY' }) => (
  <a className="btn btn-ghost sp-link" href={url} target="_blank" rel="noreferrer">
    <SpotifyMark icon height={21} />
    <span>{label}</span>
  </a>
);
