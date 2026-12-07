import { Link } from 'react-router-dom';
import type { Track } from '../lib/types';
import { trackPath } from '../lib/types';

export const TrackRow = ({ track, right }: { track: Track; right?: string }) => (
  <Link className="track-row" to={trackPath(track)}>
    {track.artUrl ? <img className="art" src={track.artUrl} alt="" loading="lazy" /> : <div className="art art-letter">{track.title[0]}</div>}
    <div className="track-meta">
      <span className="t" title={track.title}>{track.title}</span>
      <span className="a" title={track.artist}>{track.artist}</span>
    </div>
    {right && <span className="live-dot small">{right}</span>}
  </Link>
);

export const TrackCard = ({ track, badge }: { track: Track; badge?: string }) => (
  <Link className="track-card" to={trackPath(track)}>
    {track.artUrl ? <img className="art-lg" src={track.artUrl} alt="" loading="lazy" /> : <div className="art-lg art-letter">{track.title[0]}</div>}
    {badge && <span className="badge">{badge}</span>}
    <span className="t" title={track.title}>{track.title}</span>
    <span className="a" title={track.artist}>{track.artist}</span>
  </Link>
);
