import type { LyricLine } from '../lib/types';
import { fmt } from '../lib/time';

type Props = {
  lines: LyricLine[];
  positionMs: number;
  onQuote: (q: { text: string; ms: number }) => void;
};

/** Three lines: the one before, the one now (big), the one next. Tap any to quote it. */
export const LyricsStrip = ({ lines, positionMs, onQuote }: Props) => {
  if (!lines.length) {
    return (
      <div className="lyrics-empty">
        <p>Lyrics show for JamVibes artist songs.</p>
        <button className="chip" onClick={() => onQuote({ text: `the part at ${fmt(positionMs)}`, ms: positionMs })}>
          Quote this moment ({fmt(positionMs)})
        </button>
      </div>
    );
  }
  let cur = lines.findIndex((l, i) => positionMs >= l.ms && (i === lines.length - 1 || positionMs < lines[i + 1].ms));
  if (cur < 0) cur = 0;
  const view = [cur - 1, cur, cur + 1].filter((i) => i >= 0 && i < lines.length);
  return (
    <div className="lyrics" aria-live="polite">
      {view.map((i) => (
        <button key={i} className={i === cur ? 'lyric now' : 'lyric'} onClick={() => onQuote(lines[i])} title="Tap to quote in the chat">
          {lines[i].text}
        </button>
      ))}
    </div>
  );
};
