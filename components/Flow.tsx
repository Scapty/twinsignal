"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isCardScreen, parseCard, parseLink, type OcrPage } from "@/lib/parse";
import { LISTENS } from "@/lib/types";
import { CityField, Joined, Pick, SignPick, type CityChoice } from "./Fields";
import { Badge, Marquee, Steps } from "./Decor";
import Upload from "./Upload";
import Waves from "./Waves";

type Step = "intro" | "card" | "you";
const TUNE: Record<Step, number> = { intro: 0, card: 0.45, you: 0.78 };

// Reading models we ship besides English, keyed by browser language. The Spotify app follows
// the phone's language, so the browser's language is a good guess for the screenshot's.
const OCR_LANGS: Record<string, string> = { fr: "fra", de: "deu", es: "spa", pt: "por", it: "ita", nl: "nld", pl: "pol", tr: "tur", sv: "swe" };

async function readScreenshots(files: File[]): Promise<OcrPage[]> {
  const { createWorker } = await import("tesseract.js");
  const local = navigator.languages.map((l) => OCR_LANGS[l.slice(0, 2).toLowerCase()]).find(Boolean);
  // The engine is served from this site and runs in the browser: the image is never uploaded.
  const worker = await createWorker(local ? [local, "eng"] : "eng", 1, {
    workerPath: `${location.origin}/ocr/worker.min.js`,
    corePath: `${location.origin}/ocr`,
    langPath: `${location.origin}/ocr`,
  });
  try {
    const pages: OcrPage[] = [];
    for (const file of files) {
      const { width, height } = await createImageBitmap(file);
      const { data } = await worker.recognize(file, {}, { blocks: true });
      // Keep each word with its position, as fractions of the image, so the card can be read by layout.
      const words = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
        .map((w) => ({ text: w.text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N},.]+$/gu, ""), x: (w.bbox.x0 + w.bbox.x1) / 2 / width, y: (w.bbox.y0 + w.bbox.y1) / 2 / height, h: (w.bbox.y1 - w.bbox.y0) / height }))
        .filter((w) => w.text);
      pages.push({ text: data.text, words });
    }
    return pages;
  } finally {
    await worker.terminate();
  }
}

const SLOGANS = ["Find your audio twin", "Someone out there has your top five", "Read on your device", "We email you when they show up", "No login", "Same songs, other side of the world"];

export default function Flow({ count, wanted }: { count: number; wanted: string[] }) {
  const router = useRouter();
  const [picking, setPicking] = useState(false);
  const [step, setStep] = useState<Step>("intro");
  const [reading, setReading] = useState(false);
  const [readNote, setReadNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mine, setMine] = useState<string | null>(null);

  const [twin, setTwin] = useState({ city: "", age: "", sign: "", listens: "", joinedMonth: "", joinedYear: "", artist1: "", artist2: "", sharedCount: "", genre: "" });
  const [self, setSelf] = useState({ age: "", sign: "", joinedMonth: "", joinedYear: "", email: "", instagram: "", website: "", note: "" });
  const [listed, setListed] = useState(true);
  const [city, setCity] = useState<CityChoice | null>(null);
  const t = (k: keyof typeof twin) => (v: string) => setTwin((s) => ({ ...s, [k]: v }));
  const s = (k: keyof typeof self) => (v: string) => setSelf((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    try { setMine(localStorage.getItem("spotmytwin")); } catch {}
  }, []);

  async function onFiles(files: File[]) {
    if (!files.length) return;
    setReading(true);
    setReadNote("");
    try {
      let gotCard = false;
      for (const page of await readScreenshots(files)) {
        if (!isCardScreen(page)) {
          const link = parseLink(page);
          setTwin((p) => ({ ...p, artist1: link.artist1, artist2: link.artist2, sharedCount: link.sharedCount ? String(link.sharedCount) : "", genre: link.genre }));
        } else {
          const card = parseCard(page);
          gotCard = Boolean(card.city && card.age && card.sign);
          setTwin((p) => ({
            ...p,
            city: card.city, age: card.age ? String(card.age) : "", sign: card.sign, listens: card.listens,
            joinedMonth: card.joinedMonth ? String(card.joinedMonth) : "", joinedYear: card.joinedYear ? String(card.joinedYear) : "",
          }));
        }
      }
      setReadNote(gotCard ? "Read from your screenshots. Check it, fix anything that is off." : "We could not read everything. Fill in the gaps by hand.");
    } catch {
      setReadNote("We could not read that image. Type the details in instead.");
    }
    setReading(false);
    setPicking(false);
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
          email: self.email, website: self.website, instagram: self.instagram, note: self.note, listed,
          twin: { ...twin, artists: [twin.artist1, twin.artist2] },
          self: { age: self.age, sign: self.sign, joinedMonth: self.joinedMonth, joinedYear: self.joinedYear, cityName: city.name, cityCc: city.cc },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.token) throw new Error(data.error || "Something went wrong on our side. Please try again in a minute.");
      try { localStorage.setItem("spotmytwin", data.token); } catch {}
      router.push(`/s/${data.token}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <main className={step === "intro" ? "page home" : "page"}>
      <header className="bar">
        <Link href="/" className="brand" onClick={() => setStep("intro")}>Spot My Twin</Link>
        <Link href="/about" className="chip">How it works</Link>
      </header>

      {step === "intro" && (
        <div className="hero">
          <h1><span className="ln">Find your</span><span className="ln twin" data-text="audio twin.">audio twin.</span></h1>
          <Badge />
        </div>
      )}
      <Waves tune={TUNE[step]} slim={step !== "intro"} />

      {step === "intro" && (
        <div className="stage">
          <p className="lede">
            Wrapped told you your audio twin exists. It did not tell you who. Put your signal on air, and we email you the moment theirs shows up.
          </p>
          <div className="cta">
            <button className="btn big" onClick={() => setPicking(true)}>Add your twin screenshots<span className="arr">→</span></button>
            <button className="link" onClick={() => setStep("card")}>or type it in</button>
          </div>
          <p className="note">
            Two Wrapped screens: “Your audio twin is close to” and “How you’re connected”. They are read on your device and never uploaded.
          </p>
          {mine && <p className="note"><Link href={`/s/${mine}`}>You are already on air. Open your signal →</Link></p>}
          {count > 0 && (
            <p className="live"><strong>{count.toLocaleString("en")}</strong> {count === 1 ? "person is" : "people are"} looking for their twin. <Link href="/wall">See the wall</Link></p>
          )}
        </div>
      )}

      {step === "card" && (
        <form className="stage" onSubmit={(e) => { e.preventDefault(); setStep("you"); scrollTo(0, 0); }}>
          <p className="step">Step 1 of 2</p>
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
          </div>
          <p className="sub">How you’re connected (optional, makes the match surer)</p>
          <div className="rows">
            <div className="row"><label htmlFor="t-a1">You hop from</label>
              <input id="t-a1" value={twin.artist1} onChange={(e) => t("artist1")(e.target.value)} placeholder="Artist" maxLength={60} /></div>
            <div className="row"><label htmlFor="t-a2">To</label>
              <input id="t-a2" value={twin.artist2} onChange={(e) => t("artist2")(e.target.value)} placeholder="Artist" maxLength={60} /></div>
            <div className="row"><label htmlFor="t-count">Artists in common</label>
              <input id="t-count" inputMode="numeric" value={twin.sharedCount} onChange={(e) => t("sharedCount")(e.target.value.replace(/\D/g, "").slice(0, 3))} placeholder="00" /></div>
            <div className="row"><label htmlFor="t-genre">Shared genre</label>
              <input id="t-genre" value={twin.genre} onChange={(e) => t("genre")(e.target.value)} placeholder="Genre" maxLength={60} /></div>
          </div>
          <div className="actions">
            <button className="btn">Next: you</button>
            <button type="button" className="link" onClick={() => setStep("intro")}>Back</button>
          </div>
        </form>
      )}

      {step === "you" && (
        <form className="stage" onSubmit={submit}>
          <p className="step">Step 2 of 2</p>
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
          </div>
          <p className="sub">Your socials: where your twin can reach you</p>
          <div className="rows">
            <div className="row"><label htmlFor="s-email">Email</label>
              <input id="s-email" type="email" value={self.email} onChange={(e) => s("email")(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
              <small>Required. This is how we tell you your twin showed up.</small></div>
            <div className="row"><label htmlFor="s-ig">Instagram</label>
              <input id="s-ig" value={self.instagram} onChange={(e) => s("instagram")(e.target.value.replace(/[^A-Za-z0-9._@]/g, "").slice(0, 31))} placeholder="@yourhandle" autoCapitalize="none" autoCorrect="off" style={{ textTransform: "none" }} />
              <small>Optional, so you can DM each other.</small></div>
            <div className="row"><label htmlFor="s-note">Note for them</label>
              <input id="s-note" value={self.note} onChange={(e) => s("note")(e.target.value)} placeholder="Optional" maxLength={140} />
              <small>Optional.</small></div>
            <input className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" value={self.website} onChange={(e) => s("website")(e.target.value)} name="website" />
          </div>
          <p className="note">Your socials and note are shown to one person only: your twin, after you have both confirmed.</p>
          <label className="check">
            <input type="checkbox" checked={listed} onChange={(e) => setListed(e.target.checked)} />
            <span>Show my search on the public wall. It shows your twin’s description, never yours or your email.</span>
          </label>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="actions">
            <button className="btn" disabled={busy}>{busy ? <><span className="spin" />Going on air</> : "Go on air"}</button>
            <button type="button" className="link" onClick={() => setStep("card")}>Back</button>
          </div>
          <p className="note">18+ only. We store what you typed here and nothing else. You can take your signal off air at any time.</p>
        </form>
      )}

      {step === "intro" && (
        <>
          <div className="tapes">
            <Marquee items={SLOGANS} />
            <Marquee items={wanted.length ? wanted : ["Is this you?", "Wanted: your audio twin", "Last heard on repeat", "Answers to your favourite song"]} reverse tone="pink" />
          </div>
          <Steps />
          <div className="cta center">
            <button className="btn big" onClick={() => { scrollTo({ top: 0, behavior: "smooth" }); setPicking(true); }}>Find my twin<span className="arr">→</span></button>
          </div>
        </>
      )}

      <Upload open={picking} reading={reading} onClose={() => setPicking(false)} onRead={onFiles}
        onManual={() => { setPicking(false); setStep("card"); }} />

      <footer>
        <span>Fan-made. Not affiliated with Spotify.</span>
        <Link href="/wall">The wall</Link>
        <Link href="/about">Privacy and how it works</Link>
      </footer>
      {step === "intro" && <div className="giant" aria-hidden="true">Spot my twin</div>}
    </main>
  );
}
