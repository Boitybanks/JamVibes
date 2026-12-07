import { useEffect, useState, type FormEvent } from 'react';
import { supabase } from '../lib/supabase';

type Item = { id: string; display_name: string; kind: 'feedback' | 'version' | 'collab'; text: string; created_at: string };

const LABEL = { feedback: 'Feedback', version: 'Version request', collab: 'Collab offer' } as const;

/** Artist corner for indie songs: fans give feedback, ask for versions, offer to collab. */
export const Feedback = ({ trackId, user }: { trackId: string; user: { id: string; name: string } }) => {
  const [items, setItems] = useState<Item[]>([]);
  const [kind, setKind] = useState<Item['kind']>('feedback');
  const [text, setText] = useState('');

  useEffect(() => {
    supabase
      .from('feedback')
      .select('*')
      .eq('track_id', trackId)
      .order('created_at', { ascending: false })
      .limit(100)
      .then(({ data }) => setItems((data ?? []) as Item[]));
  }, [trackId]);

  const versionCounts = items
    .filter((i) => i.kind === 'version')
    .reduce<Record<string, number>>((acc, i) => {
      const k = i.text.trim().toLowerCase();
      acc[k] = (acc[k] ?? 0) + 1;
      return acc;
    }, {});
  const topVersions = Object.entries(versionCounts).sort((a, b) => b[1] - a[1]).slice(0, 4);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const { data } = await supabase
      .from('feedback')
      .insert({ track_id: trackId, user_id: user.id, display_name: user.name, kind, text: text.trim() })
      .select()
      .single();
    if (data) setItems((x) => [data as Item, ...x]);
    setText('');
  };

  return (
    <div className="feedback">
      {topVersions.length > 0 && (
        <section>
          <h2>Fans are asking for</h2>
          {topVersions.map(([v, n]) => (
            <button key={v} className="vote" onClick={() => { setKind('version'); setText(v); }}>
              <span>{v}</span>
              <span className="muted">{n} {n === 1 ? 'request' : 'requests'}</span>
            </button>
          ))}
        </section>
      )}
      <form onSubmit={submit} className="feedback-form">
        <div className="seg" role="radiogroup" aria-label="What are you sending?">
          {(Object.keys(LABEL) as Item['kind'][]).map((k) => (
            <button type="button" key={k} role="radio" aria-checked={kind === k} className={kind === k ? 'chip on' : 'chip'} onClick={() => setKind(k)}>
              {LABEL[k]}
            </button>
          ))}
        </div>
        <label htmlFor="fb" className="sr-only">Your message to the artist</label>
        <textarea
          id="fb"
          rows={2}
          maxLength={500}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={kind === 'version' ? 'e.g. acoustic version, amapiano remix' : kind === 'collab' ? 'Tell the artist what you can add' : 'What would make this song even better?'}
        />
        <button className="btn">Send to the artist</button>
      </form>
      <section>
        {items.map((i) => (
          <div key={i.id} className="card">
            <span className="muted small">{i.display_name} · {LABEL[i.kind]}</span>
            <p>{i.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
};
