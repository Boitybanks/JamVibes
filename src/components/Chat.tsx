import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { ChatMessage } from '../lib/types';
import { fmt } from '../lib/time';
import { supabase } from '../lib/supabase';

type Quote = { text: string; ms: number };

type Props = {
  messages: ChatMessage[];
  myId: string;
  quiet: boolean;
  typing: string[];
  quote: Quote | null;
  clearQuote: () => void;
  onTyping: (t: boolean) => void;
  onSend: (text: string, quote: Quote | null, tag: string | null) => Promise<ChatMessage | null>;
};

export const shareUrl = (m: Pick<ChatMessage, 'id'>) => `${window.location.origin}/m/${m.id}`;

const shareMessage = async (m: ChatMessage) => {
  const url = shareUrl(m);
  const text = m.tag ? `${m.tag}, this part is for you` : 'Listen to this part';
  if (navigator.share) {
    await navigator.share({ title: 'JamVibes', text, url }).catch(() => undefined);
    return 'shared';
  }
  await navigator.clipboard.writeText(url);
  return 'copied';
};

const colorFor = (s: string) => ['#FFB547', '#4DE8E0', '#FF5E8A', '#B79CFF', '#7CF2A8'][[...s].reduce((a, c) => a + c.charCodeAt(0), 0) % 5];

export const Chat = ({ messages, myId, quiet, typing, quote, clearQuote, onTyping, onSend }: Props) => {
  const [draft, setDraft] = useState('');
  const [dedicate, setDedicate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => bottom.current?.scrollIntoView({ block: 'end' }), [messages.length]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    let text = draft.trim();
    let tag: string | null = null;
    const m = text.match(/^(@[\w.]{1,30})\s*(.*)$/s);
    if (m && quote) {
      tag = m[1];
      text = m[2].trim();
    }
    if (!text && quote) text = tag ? 'This part is for you.' : 'This part hits hard.';
    if (!text) return;
    setBusy(true);
    try {
      const sent = await onSend(text, quote, tag);
      setDraft('');
      setDedicate(false);
      clearQuote();
      if (sent && tag) setNotice(`${await shareMessage(sent)} link for ${tag}`);
    } catch {
      setNotice('Could not send. Check your connection.');
    } finally {
      setBusy(false);
    }
  };

  const report = async (id: string) => {
    await supabase.from('reports').insert({ message_id: id });
    setNotice('Thanks. We will look at it.');
  };

  return (
    <div className="chat">
      <div className="chat-list">
        {messages.length === 0 && <p className="muted center">Nobody has said anything yet. Say how this song makes you feel.</p>}
        {messages.map((m) => {
          const mine = m.user_id === myId;
          return (
            <div key={m.id} className={mine ? 'msg mine' : 'msg'}>
              <div className="avatar" style={{ background: colorFor(m.display_name) }} aria-hidden="true">
                {m.display_name[0]?.toUpperCase()}
              </div>
              <div className="bubble">
                <span className="who">{mine ? 'You' : m.display_name}</span>
                {m.tag && <span className="dedication">Dedicated to {m.tag}</span>}
                {m.quote && (
                  <span className="quote">
                    “{m.quote}” {m.quote_ms != null && <em>{fmt(m.quote_ms)}</em>}
                  </span>
                )}
                <span className="text">{m.text}</span>
                <span className="msg-actions">
                  {m.quote && (
                    <button className="link-btn" onClick={async () => setNotice(`Link ${await shareMessage(m)}`)}>
                      Share this part
                    </button>
                  )}
                  {!mine && (
                    <button className="link-btn" onClick={() => report(m.id)}>
                      Report
                    </button>
                  )}
                </span>
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      {notice && (
        <button className="notice" onClick={() => setNotice(null)}>
          {notice} ×
        </button>
      )}

      {quiet ? (
        <p className="quiet-note">Just vibing. You can read along. Nobody sees you here.</p>
      ) : (
        <div className="composer">
          <span className="typing" aria-live="polite">
            {typing.length === 1 ? `${typing[0]} is typing…` : typing.length > 1 ? `${typing[0]} and ${typing.length - 1} others are typing…` : ' '}
          </span>
          {quote && (
            <div className="quote-chip">
              <span>
                Quoting {fmt(quote.ms)}: “{quote.text}”
              </span>
              <button
                className={dedicate ? 'chip on' : 'chip'}
                onClick={() => {
                  setDedicate(!dedicate);
                  if (!dedicate && !draft.startsWith('@')) setDraft('@' + draft);
                }}
              >
                Dedicate
              </button>
              <button className="icon-btn small" aria-label="Remove quote" onClick={clearQuote}>
                ×
              </button>
            </div>
          )}
          <form onSubmit={submit} className="composer-row">
            <label htmlFor="chatbox" className="sr-only">
              Message the room
            </label>
            <input
              id="chatbox"
              value={draft}
              maxLength={500}
              autoComplete="off"
              onChange={(e) => {
                setDraft(e.target.value);
                onTyping(e.target.value.length > 0);
              }}
              placeholder={dedicate ? 'Type @name, then your message' : quote ? 'This part hits hard because…' : 'How is this song making you feel?'}
            />
            <button className="send" aria-label="Send" disabled={busy}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 12h14" />
                <path d="M13 6l6 6-6 6" />
              </svg>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
