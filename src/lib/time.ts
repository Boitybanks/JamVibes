export const fmt = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Parse LRC lyrics: "[01:23.45] line". Lines without a time are dropped. */
export const parseLrc = (lrc: string) =>
  lrc
    .split(/\r?\n/)
    .flatMap((row) => {
      const m = row.match(/^\s*\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
      if (!m) return [];
      const text = m[3].trim();
      return text ? [{ ms: Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000), text }] : [];
    })
    .sort((a, b) => a.ms - b.ms);
