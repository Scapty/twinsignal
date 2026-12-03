"use client";
import { useEffect, useRef } from "react";

const GREEN = "30,215,96";
const PINK = "255,95,162";
const STRANDS = 6;

/**
 * Two ribbons of sound: yours (green) and your twin's (pink). Drawn additively, so they turn white where they meet.
 * `tune` goes from 0 (far apart) to 1 (locked in phase). `solo` hides the twin
 * behind a faint ghost: you are on air but nobody has answered yet.
 * The ribbons swell under the pointer.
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
    let w = 0, h = 0, raf = 0, cur = target.current, pointer = -1, touch = 0;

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
    const onMove = (e: PointerEvent) => {
      pointer = e.clientX / innerWidth;
      touch = 1;
    };

    // A voice-like shape: three sines under an envelope that pins both ends to the axis.
    const shape = (u: number, t: number, detune: number, phase: number) => {
      const f = 1 + detune;
      const swell = 1 + 0.55 * touch * Math.exp(-((u - pointer) ** 2) / 0.012);
      return swell * Math.sin(Math.PI * u) ** 1.4 *
        (Math.sin(u * 9 * f + t * 1.3 + phase) * 0.55 + Math.sin(u * 23 * f - t * 0.9 + phase * 1.7) * 0.27 + Math.sin(u * 47 * f + t * 2.2) * 0.1);
    };

    // One ribbon = several strands of the same wave, each slightly behind the last and fainter.
    const ribbon = (t: number, rgb: string, detune: number, phase: number, strength: number, spread: number, glow = 0) => {
      for (let i = STRANDS - 1; i >= 0; i--) {
        const k = i / (STRANDS - 1);
        const fade = ctx.createLinearGradient(0, 0, w, 0);
        const a = strength * (1 - k) ** 1.6;
        fade.addColorStop(0, `rgba(${rgb},0)`);
        fade.addColorStop(0.18, `rgba(${rgb},${a})`);
        fade.addColorStop(0.82, `rgba(${rgb},${a})`);
        fade.addColorStop(1, `rgba(${rgb},0)`);
        ctx.beginPath();
        for (let x = 0; x <= w; x += 4) {
          const y = h / 2 + h * 0.36 * (1 - k * 0.3) * shape(x / w, t - k * spread, detune, phase + k * spread * 1.5);
          if (x) ctx.lineTo(x, y);
          else ctx.moveTo(x, y);
        }
        ctx.strokeStyle = fade;
        ctx.lineWidth = i ? 1.2 : 2.6;
        ctx.stroke();
        // Glow: a wide faint pass under the leading strand. Far cheaper on phones than a canvas shadow.
        if (!i && glow) {
          ctx.globalAlpha = glow;
          ctx.lineWidth = 12;
          ctx.stroke();
          ctx.lineWidth = 6;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
    };

    const frame = (ms: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible) return; // scrolled out of view: do no work
      resize();
      const t = still ? 0 : ms / 1000;
      cur += (target.current - cur) * 0.03;
      touch *= 0.985;
      const off = 1 - cur; // how far the twin's wave is from yours
      const locked = off < 0.03;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter"; // overlapping strands add up to a glow
      ribbon(t, GREEN, 0, 0, 1, 0.5, locked ? 0.3 + 0.08 * Math.sin(t * 2) : 0.16);
      if (soloRef.current) ribbon(t, PINK, 0.4, t * 0.25, 0.16, 0.3);
      else ribbon(t, PINK, off * 0.36, off * Math.PI, locked ? 0.95 : 0.7, 0.5 * off + 0.08);
      ctx.globalCompositeOperation = "source-over";
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    addEventListener("pointermove", onMove, { passive: true });
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <div className={slim ? "band slim" : "band"} aria-hidden="true">
      <canvas ref={ref} />
    </div>
  );
}
