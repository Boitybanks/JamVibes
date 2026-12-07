import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Chat } from '../components/Chat';
import { LyricsStrip } from '../components/LyricsStrip';
import { PlayOnSpotify, SpotifyMark } from '../components/SpotifyMark';
import { Visualizer } from '../components/Visualizer';
import { Feedback } from '../components/Feedback';
import { loadTrack } from '../lib/indie';
import { useMe } from '../lib/me';
import { createPlayer, hasSpotify, playOnDevice, setRepeat, type SpotifyPlayer } from '../lib/spotify';
import { fmt } from '../lib/time';
import type { Track } from '../lib/types';
import { useRoom } from '../lib/useRoom';

type Quote = { text: string; ms: number };

export const Room = () => {
  const { source = 'spotify', id = '' } = useParams();
  const [params] = useSearchParams();
  const startMs = Number(params.get('t') ?? 0) || 0;
  const { user, spotify } = useMe();

  const [track, setTrack] = useState<Track | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(startMs);
  const [repeat, setRepeatOn] = useState(true);
  const [loops, setLoops] = useState(1);
  const [quiet, setQuiet] = useState(false);
  const [quote, setQuote] = useState<Quote | null>(null);
  const [tab, setTab] = useState<'chat' | 'artist'>('chat');
  const [playError, setPlayError] = useState<string | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);

  const room = useRoom(track, user);

  useEffect(() => {
    setTrack(null);
    setLoadError(null);
    loadTrack(source, id)
      .then(setTrack)
      .catch((e) => setLoadError(e.message ?? 'Could not load this song'));
  }, [source, id]);

  /* ---------- indie playback: our own audio + real analyser ---------- */
  const audio = useRef<HTMLAudioElement>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const audioCtx = useRef<AudioContext | null>(null);

  const startIndie = async () => {
    const el = audio.current;
    if (!el) return;
    if (!audioCtx.current) {
      const ctx = new AudioContext();
      const src = ctx.createMediaElementSource(el);
      const an = ctx.createAnalyser();
      an.fftSize = 256;
      an.smoothingTimeConstant = 0.8;
      src.connect(an);
      an.connect(ctx.destination);
      audioCtx.current = ctx;
      setAnalyser(an);
    }
    await audioCtx.current.resume();
    if (el.paused) await el.play();
    else el.pause();
  };

  useEffect(() => {
    const el = audio.current;
    if (!el || track?.source !== 'indie') return;
    el.currentTime = startMs / 1000;
    let raf = 0;
    const tick = () => {
      setPosition(el.currentTime * 1000);
      raf = requestAnimationFrame(tick);
    };
    const onPlay = () => setPlaying(true);
    const onPause = () => setPlaying(false);
    const onEnded = () => setPlaying(false);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
    };
  }, [track, startMs]);

  // Count repeats: when position jumps back to the start while looping.
  const lastPos = useRef(0);
  useEffect(() => {
    if (repeat && lastPos.current > 5000 && position < 1500) setLoops((n) => n + 1);
    lastPos.current = position;
  }, [position, repeat]);

  /* ---------- Spotify playback: Web Playback SDK (Premium) ---------- */
  const sp = useRef<{ player: SpotifyPlayer; deviceId: Promise<string> } | null>(null);
  const canPlaySpotifyHere = hasSpotify() && spotify?.product === 'premium';

  useEffect(() => {
    if (track?.source !== 'spotify' || !canPlaySpotifyHere) return;
    let poll = 0;
    let cancelled = false;
    createPlayer(
      (s) => {
        if (!s) return;
        setPlaying(!s.paused);
        setPosition(s.position);
      },
      setPlayError,
    ).then((p) => {
      if (cancelled) return p.player.disconnect();
      sp.current = p;
      poll = window.setInterval(async () => {
        const s = await p.player.getCurrentState();
        if (s) setPosition(s.position);
      }, 500);
    });
    return () => {
      cancelled = true;
      window.clearInterval(poll);
      sp.current?.player.disconnect();
      sp.current = null;
    };
  }, [track, canPlaySpotifyHere]);

  const startedSpotify = useRef(false);
  const toggleSpotify = async () => {
    if (!sp.current || !track) return;
    try {
      await sp.current.player.activateElement?.();
      const deviceId = await sp.current.deviceId;
      if (!startedSpotify.current) {
        startedSpotify.current = true;
        await playOnDevice(deviceId, track.id, startMs);
        await setRepeat(deviceId, repeat).catch(() => undefined);
      } else await sp.current.player.togglePlay();
    } catch (e) {
      setPlayError(e instanceof Error ? e.message : 'Could not play');
    }
  };

  const toggleRepeat = async () => {
    const next = !repeat;
    setRepeatOn(next);
    if (audio.current) audio.current.loop = next;
    if (sp.current && startedSpotify.current) setRepeat(await sp.current.deviceId, next).catch(() => undefined);
  };

  const togglePlay = track?.source === 'indie' ? startIndie : toggleSpotify;
  const pickQuote = useCallback((q: Quote) => {
    setQuote(q);
    setQuiet(false);
    setTab('chat');
  }, []);

  if (loadError)
    return (
      <div className="page center-page">
        <p>{loadError}</p>
        <Link className="btn" to="/">
          Back home
        </Link>
      </div>
    );
  if (!track || !user) return <div className="page center-page muted">Opening the room…</div>;

  const isSpotify = track.source === 'spotify';
  const durationMs = track.durationMs ?? audioDuration;
  const canControl = !isSpotify || canPlaySpotifyHere;

  return (
    <div className="room">
      <header className="room-head">
        <Link to="/" className="icon-btn" aria-label="Back">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </Link>
        {track.artUrl && <img className="art-sm" src={track.artUrl} alt="" />}
        <div className="room-title">
          <h1 title={track.title}>{track.title}</h1>
          <p>
            <span title={track.artist}>{track.artist}</span> · <span className="live-dot">{room.listeners} listening now</span>
          </p>
        </div>
        {isSpotify && <SpotifyMark icon />}
      </header>

      <section className="stage">
        <Visualizer analyser={analyser} playing={playing} />
        <LyricsStrip lines={track.lyrics ?? []} positionMs={position} onQuote={pickQuote} />

        {canControl ? (
          <div className="controls">
            <button className="play" onClick={togglePlay} aria-label={playing ? 'Pause' : 'Play'}>
              {playing ? (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="5" width="4" height="14" rx="1" />
                  <rect x="14" y="5" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 5l12 7-12 7z" />
                </svg>
              )}
            </button>
            <div className="progress">
              <div className="bar">
                <div style={{ width: `${durationMs ? Math.min(100, (position / durationMs) * 100) : 0}%` }} />
              </div>
              <div className="times">
                <span>{fmt(position)}</span>
                <span>{repeat ? `On repeat · play ${loops}` : fmt(durationMs)}</span>
              </div>
            </div>
            <button className={repeat ? 'icon-btn on' : 'icon-btn'} onClick={toggleRepeat} aria-label="Repeat" aria-pressed={repeat}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M17 2l4 4-4 4" />
                <path d="M3 11V9a3 3 0 013-3h15" />
                <path d="M7 22l-4-4 4-4" />
                <path d="M21 13v2a3 3 0 01-3 3H3" />
              </svg>
            </button>
          </div>
        ) : (
          <div className="embed">
            {/* Spotify's own player: works for free users too. */}
            <iframe
              title={`${track.title} on Spotify`}
              src={`https://open.spotify.com/embed/track/${track.id}?theme=0`}
              height="80"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            />
          </div>
        )}
        {playError && <p className="error small">{playError}</p>}
        {isSpotify && track.spotifyUrl && <PlayOnSpotify url={track.spotifyUrl} />}
        {track.audioUrl && <audio ref={audio} src={track.audioUrl} crossOrigin="anonymous" loop={repeat} preload="auto" onLoadedMetadata={(e) => setAudioDuration(e.currentTarget.duration * 1000 || 0)} />}
      </section>

      <div className="room-bar">
        {track.source === 'indie' ? (
          <div className="tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'chat'} className={tab === 'chat' ? 'tab on' : 'tab'} onClick={() => setTab('chat')}>
              Room chat
            </button>
            <button role="tab" aria-selected={tab === 'artist'} className={tab === 'artist' ? 'tab on' : 'tab'} onClick={() => setTab('artist')}>
              Talk to the artist
            </button>
          </div>
        ) : (
          <span className="room-bar-title">Room chat</span>
        )}
        <button className={quiet ? 'chip on' : 'chip'} aria-pressed={quiet} onClick={() => setQuiet(!quiet)}>
          Just vibing
        </button>
      </div>

      {tab === 'artist' && track.source === 'indie' ? (
        <Feedback trackId={track.id} user={user} />
      ) : (
        <Chat
          messages={room.messages}
          myId={user.id}
          quiet={quiet}
          typing={room.typing}
          quote={quote}
          clearQuote={() => setQuote(null)}
          onTyping={room.setTyping}
          onSend={room.send}
        />
      )}
    </div>
  );
};
