import { useEffect, useRef } from 'react';

type Props = {
  /** Real audio analyser (indie songs). Without it we draw a calm ambient glow that is NOT synced to the music. */
  analyser?: AnalyserNode | null;
  playing: boolean;
  height?: number;
};

const BARS = 40;

export const Visualizer = ({ analyser, playing, height = 84 }: Props) => {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ctx = c.getContext('2d')!;
    const data = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let raf = 0;
    const draw = (t: number) => {
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== w * dpr) {
        c.width = w * dpr;
        c.height = h * dpr;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      if (analyser && data) analyser.getByteFrequencyData(data);
      const gap = 3;
      const bw = (w - gap * (BARS - 1)) / BARS;
      const grad = ctx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, '#FF5E8A');
      grad.addColorStop(1, '#FFB547');
      ctx.fillStyle = grad;
      ctx.shadowColor = '#FF5E8A';
      ctx.shadowBlur = 12;
      for (let i = 0; i < BARS; i++) {
        let v: number;
        if (data) {
          const idx = Math.floor(Math.pow(i / BARS, 1.6) * data.length * 0.7);
          v = data[idx] / 255;
        } else {
          const slow = reduce ? 0 : t / 1400;
          v = playing ? 0.25 + 0.2 * Math.sin(slow + i * 0.45) + 0.12 * Math.sin(slow * 1.7 + i * 0.9) : 0.08;
        }
        const bh = Math.max(4, v * h);
        ctx.beginPath();
        ctx.roundRect(i * (bw + gap), (h - bh) / 2, bw, bh, bw / 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [analyser, playing]);

  return <canvas ref={canvas} aria-hidden="true" style={{ width: '100%', height, display: 'block' }} />;
};
