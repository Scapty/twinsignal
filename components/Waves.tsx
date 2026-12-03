"use client";
import { useEffect, useRef } from "react";

/**
 * Two waveforms: yours (orange) and your twin's (paper).
 * `tune` goes from 0 (far apart) to 1 (locked in phase). `solo` hides the twin
 * behind a faint ghost: you are on air but nobody has answered yet.
 */
export default function Waves({ tune, solo = false, slim = false }: { tune: number; solo?: boolean; slim?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const target = useRef(tune);
  const soloRef = useRef(solo);
  target.current = tune;
  soloRef.current = solo;

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0, raf = 0, cur = target.current, pointer = 0.5;

    // Called from the draw loop, so a resize never leaves a cleared, empty frame.
    const resize = () => {
      if (canvas.clientWidth === w && canvas.clientHeight === h) return;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const onMove = (e: PointerEvent) => (pointer = e.clientX / innerWidth);

    // A voice-like shape: three sines under an envelope that pins both ends to the axis.
    const y = (u: number, t: number, detune: number, phase: number) => {
      const f = 1 + detune;
      return Math.sin(Math.PI * u) ** 1.4 *
        (Math.sin(u * 9 * f + t * 1.3 + phase) * 0.55 + Math.sin(u * 23 * f - t * 0.9 + phase * 1.7) * 0.27 + Math.sin(u * 47 * f + t * 2.2) * 0.1);
    };
    const line = (t: number, color: string, detune: number, phase: number, alpha: number, width: number) => {
      const amp = h * 0.42;
      ctx.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const py = h / 2 + amp * y(x / w, t, detune, phase);
        if (x) ctx.lineTo(x, py);
        else ctx.moveTo(x, py);
      }
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    };
    const frame = (ms: number) => {
      resize();
      const t = still ? 0 : ms / 1000;
      cur += (target.current - cur) * 0.035;
      const off = 1 - cur; // how far the twin's wave is from yours
      const locked = off < 0.02;
      ctx.clearRect(0, 0, w, h);
      ctx.shadowColor = "#ff4a1c";
      ctx.shadowBlur = locked ? 22 : 0;
      line(t, "#ff4a1c", 0, 0, 1, 2);
      if (soloRef.current) line(t, "#f1ebdf", 0.4, t * 0.25, 0.14, 1);
      else line(t, "#f1ebdf", off * (0.36 + (pointer - 0.5) * 0.3), off * Math.PI, locked ? 1 : 0.8, locked ? 2.5 : 1.5);
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    addEventListener("pointermove", onMove);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div className={slim ? "band slim" : "band"} aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
