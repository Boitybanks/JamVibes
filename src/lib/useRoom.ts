import { useCallback, useEffect, useRef, useState } from 'react';
import type { RealtimeChannel } from '@supabase/supabase-js';
import { supabase } from './supabase';
import type { ChatMessage, Track } from './types';
import { roomId } from './types';

type Presence = { user_id: string; name: string; typing: boolean };

/** Live chat + who is here + who is typing, for one song's room. */
export const useRoom = (track: Track | null, me: { id: string; name: string } | null) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [listeners, setListeners] = useState<Presence[]>([]);
  const channel = useRef<RealtimeChannel | null>(null);
  const typingTimer = useRef<number | undefined>(undefined);
  const id = track ? roomId(track) : null;

  useEffect(() => {
    if (!id || !me || !track) return;
    let alive = true;
    supabase
      .from('messages')
      .select('*')
      .eq('room_id', id)
      .order('created_at', { ascending: false })
      .limit(60)
      .then(({ data }) => alive && setMessages((data ?? []).reverse()));

    const ch = supabase.channel(`room:${id}`, { config: { presence: { key: me.id } } });
    ch.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${id}` }, (p) =>
      setMessages((m) => (m.some((x) => x.id === p.new.id) ? m : [...m, p.new as ChatMessage].slice(-200))),
    )
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'messages', filter: `room_id=eq.${id}` }, (p) =>
        setMessages((m) => m.filter((x) => x.id !== (p.old as { id: string }).id)),
      )
      .on('presence', { event: 'sync' }, () => {
        const state = ch.presenceState<Presence>();
        setListeners(Object.values(state).map((v) => v[0]));
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') ch.track({ user_id: me.id, name: me.name, typing: false });
      });
    channel.current = ch;

    // Tell the lobby which song I'm in, so Home can show "rooms buzzing now".
    const lobby = supabase.channel('lobby', { config: { presence: { key: me.id } } });
    lobby.subscribe((status) => {
      if (status === 'SUBSCRIBED')
        lobby.track({ room: id, source: track.source, id: track.id, title: track.title, artist: track.artist, art: track.artUrl ?? null });
    });

    return () => {
      alive = false;
      supabase.removeChannel(ch);
      supabase.removeChannel(lobby);
      channel.current = null;
    };
  }, [id, me, track]);

  const setTyping = useCallback(
    (typing: boolean) => {
      if (!channel.current || !me) return;
      channel.current.track({ user_id: me.id, name: me.name, typing });
      window.clearTimeout(typingTimer.current);
      if (typing) typingTimer.current = window.setTimeout(() => channel.current?.track({ user_id: me.id, name: me.name, typing: false }), 3000);
    },
    [me],
  );

  const send = useCallback(
    async (text: string, quote?: { text: string; ms: number } | null, tag?: string | null) => {
      if (!id || !me) return null;
      const { data, error } = await supabase
        .from('messages')
        .insert({ room_id: id, user_id: me.id, display_name: me.name, text, quote: quote?.text ?? null, quote_ms: quote?.ms ?? null, tag: tag ?? null })
        .select()
        .single();
      if (error) throw error;
      setMessages((m) => (m.some((x) => x.id === data.id) ? m : [...m, data as ChatMessage]));
      setTyping(false);
      return data as ChatMessage;
    },
    [id, me, setTyping],
  );

  const typing = listeners.filter((l) => l.typing && l.user_id !== me?.id).map((l) => l.name);
  return { messages, listeners: listeners.length, typing, send, setTyping };
};

export type LiveRoom = { room: string; source: 'spotify' | 'indie'; id: string; title: string; artist: string; art: string | null; count: number };

/** All rooms with people in them right now. */
export const useLobby = () => {
  const [rooms, setRooms] = useState<LiveRoom[]>([]);
  useEffect(() => {
    const ch = supabase.channel('lobby');
    ch.on('presence', { event: 'sync' }, () => {
      const byRoom = new Map<string, LiveRoom>();
      for (const metas of Object.values(ch.presenceState<Omit<LiveRoom, 'count'>>())) {
        const m = metas[0];
        if (!m?.room) continue;
        const r = byRoom.get(m.room);
        if (r) r.count += 1;
        else byRoom.set(m.room, { ...m, count: 1 });
      }
      setRooms([...byRoom.values()].sort((a, b) => b.count - a.count));
    }).subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, []);
  return rooms;
};
