"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { parseCard } from "@/lib/parse";
import { LISTENS } from "@/lib/types";
import { CityField, Joined, Pick, SignPick, type CityChoice } from "./Fields";
import Waves from "./Waves";

type Step = "intro" | "card" | "you";
const TUNE: Record<Step, number> = { intro: 0, card: 0.45, you: 0.78 };

async function readScreenshot(file: File): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  // The engine is served from this site and runs in the browser: the image is never uploaded.
  const worker = await createWorker("eng", 1, {
    workerPath: `${location.origin}/ocr/worker.min.js`,
    corePath: `${location.origin}/ocr`,
    langPath: `${location.origin}/ocr`,
  });
  try {
    return (await worker.recognize(file)).data.text;
  } finally {
    await worker.terminate();
  }
}

export default function Flow({ count }: { count: number }) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("intro");
  const [reading, setReading] = useState(false);
  const [readNote, setReadNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mine, setMine] = useState<string | null>(null);

  const [twin, setTwin] = useState({ city: "", age: "", sign: "", listens: "", joinedMonth: "", joinedYear: "", artist1: "", artist2: "" });
  const [self, setSelf] = useState({ age: "", sign: "", joinedMonth: "", joinedYear: "", email: "", website: "" });
  const [city, setCity] = useState<CityChoice | null>(null);
  const t = (k: keyof typeof twin) => (v: string) => setTwin((s) => ({ ...s, [k]: v }));
  const s = (k: keyof typeof self) => (v: string) => setSelf((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    try { setMine(localStorage.getItem("twinsignal")); } catch {}
  }, []);

  async function onFile(file?: File) {
    if (!file) return;
    setReading(true);
    setReadNote("");
    try {
      const card = parseCard(await readScreenshot(file));
      setTwin((p) => ({
        ...p,
        city: card.city, age: card.age ? String(card.age) : "", sign: card.sign, listens: card.listens,
        joinedMonth: card.joinedMonth ? String(card.joinedMonth) : "", joinedYear: card.joinedYear ? String(card.joinedYear) : "",
      }));
      const got = [card.city, card.age, card.sign].filter(Boolean).length;
      setReadNote(got === 3 ? "Read from your screenshot. Check it, fix anything that is off." : "We could not read everything. Fill in the gaps by hand.");
    } catch {
      setReadNote("We could not read that image. Type the details in instead.");
    }
    setReading(false);
    setStep("card");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!city) return setError("Pick your nearest big city from the list.");
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/signals", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: self.email, website: self.website,
          twin: { ...twin, artists: [twin.artist1, twin.artist2] },
          self: { age: self.age, sign: self.sign, joinedMonth: self.joinedMonth, joinedYear: self.joinedYear, cityName: city.name, cityCc: city.cc },
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
      try { localStorage.setItem("twinsignal", data.token); } catch {}
      router.push(`/s/${data.token}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <main className="page">
      <header className="bar">
        <Link href="/" className="brand" onClick={() => setStep("intro")}><span className="dot" />Twin Signal</Link>
        <Link href="/about" className="dim">How it works</Link>
      </header>

      {step === "intro" && (
        <h1>Someone is playing <em>your songs.</em></h1>
      )}
      <Waves tune={TUNE[step]} slim={step !== "intro"} />
      <div className="dial"><span className="needle" style={{ left: `${18 + TUNE[step] * 64}%` }} /></div>

      {step === "intro" && (
        <>
          <p className="lede">
            Wrapped told you your audio twin exists. It did not tell you who. Put your signal on air, and we email you the moment theirs shows up.
          </p>
          <div className="cta">
            <button className="btn" disabled={reading} onClick={() => fileRef.current?.click()}>
              {reading ? "Reading your card…" : "Drop your twin card"}
            </button>
            <button className="link" onClick={() => setStep("card")}>or type it in</button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
          <p className="note">
            Use the screenshot that starts with “Your audio twin is close to”. It is read on your device and never uploaded.
          </p>
          {mine && <p className="note"><Link href={`/s/${mine}`}>You are already on air. Open your signal →</Link></p>}
          {count > 0 && <p className="note">{count.toLocaleString("en")} {count === 1 ? "signal" : "signals"} on air right now.</p>}
        </>
      )}

      {step === "card" && (
        <form onSubmit={(e) => { e.preventDefault(); setStep("you"); scrollTo(0, 0); }}>
          <p className="step">01 / Their card</p>
          <h2>What Wrapped says about <em>your twin</em></h2>
          {readNote && <p className="note">{readNote}</p>}
          <div className="rows">
            <div className="row"><label htmlFor="t-city">Close to</label>
              <input id="t-city" value={twin.city} onChange={(e) => t("city")(e.target.value)} placeholder="City, Country" required maxLength={80} /></div>
            <div className="row"><label htmlFor="t-age">Age</label>
              <input id="t-age" inputMode="numeric" pattern="[0-9]{2}" value={twin.age} onChange={(e) => t("age")(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="00" required /></div>
            <div className="row"><label htmlFor="t-sign">Star sign</label><SignPick id="t-sign" value={twin.sign} onChange={t("sign")} /></div>
            <div className="row"><label htmlFor="t-listens">Usually listens</label>
              <Pick id="t-listens" value={twin.listens} onChange={t("listens")} options={LISTENS} placeholder="Optional" /></div>
            <div className="row"><span className="k">Joined Spotify</span>
              <Joined month={twin.joinedMonth} year={twin.joinedYear} onMonth={t("joinedMonth")} onYear={t("joinedYear")} /></div>
            <div className="row"><label htmlFor="t-a1">Connected by</label>
              <div className="pair">
                <input id="t-a1" value={twin.artist1} onChange={(e) => t("artist1")(e.target.value)} placeholder="Artist" maxLength={60} />
                <input aria-label="Second artist" value={twin.artist2} onChange={(e) => t("artist2")(e.target.value)} placeholder="Artist" maxLength={60} />
              </div>
              <small>Optional. The two artists on your “How you’re connected” screen.</small></div>
          </div>
          <div className="actions">
            <button className="btn">Next: you</button>
            <button type="button" className="link" onClick={() => setStep("intro")}>Back</button>
          </div>
        </form>
      )}

      {step === "you" && (
        <form onSubmit={submit}>
          <p className="step">02 / You</p>
          <h2>What their card says about <em>you</em></h2>
          <p className="note">Your twin’s Wrapped describes you the same way. This is how we tell it is really them. It is never shown publicly.</p>
          <div className="rows">
            <div className="row"><label htmlFor="s-age">Your age</label>
              <input id="s-age" inputMode="numeric" pattern="[0-9]{2}" value={self.age} onChange={(e) => s("age")(e.target.value.replace(/\D/g, "").slice(0, 2))} placeholder="00" required /></div>
            <div className="row"><label htmlFor="s-sign">Your sign</label><SignPick id="s-sign" value={self.sign} onChange={s("sign")} /></div>
            <div className="row"><label htmlFor="self-city">Big city near you</label><CityField value={city} onPick={setCity} /></div>
            <div className="row"><span className="k">You joined</span>
              <Joined month={self.joinedMonth} year={self.joinedYear} onMonth={s("joinedMonth")} onYear={s("joinedYear")} />
              <small>Optional. When you joined Spotify, if you know it. Makes the match surer.</small></div>
            <div className="row"><label htmlFor="s-email">Email</label>
              <input id="s-email" type="email" value={self.email} onChange={(e) => s("email")(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
              <small>Only used to tell you your twin showed up. They see it only if you both confirm.</small></div>
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={self.website} onChange={(e) => s("website")(e.target.value)} name="website" />
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button className="btn" disabled={busy}>{busy ? "Going on air…" : "Go on air"}</button>
            <button type="button" className="link" onClick={() => setStep("card")}>Back</button>
          </div>
          <p className="note">18+ only. We store what you typed here and nothing else. You can take your signal off air at any time.</p>
        </form>
      )}

      <footer>
        <span>Fan-made. Not affiliated with Spotify.</span>
        <Link href="/about">Privacy and how it works</Link>
      </footer>
    </main>
  );
}
