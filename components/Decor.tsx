/** Purely decorative pieces of the home page. */

export function Marquee({ items, reverse = false, tone = "green" }: { items: string[]; reverse?: boolean; tone?: "green" | "pink" }) {
  // The list is rendered twice so the loop has no seam.
  const run = [...items, ...items];
  return (
    <div className={`tape ${tone}${reverse ? " rev" : ""}`} aria-hidden="true">
      <div className="tape-run">
        {[0, 1].map((k) => (
          <span key={k}>{run.map((t, i) => <i key={i}>{t} <b>✶</b></i>)}</span>
        ))}
      </div>
    </div>
  );
}

export function Badge() {
  return (
    <svg className="badge" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="60" />
      <defs><path id="ring" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" /></defs>
      <text><textPath href="#ring">FAN-MADE ✶ FREE ✶ NO LOGIN ✶ 18+ ✶</textPath></text>
      <path className="star" d="M60 38 L65 55 L82 60 L65 65 L60 82 L55 65 L38 60 L55 55 Z" />
    </svg>
  );
}

const STEPS = [
  ["01", "Screenshot your twin", "Two screens from your Wrapped. They are read on your phone and never uploaded."],
  ["02", "Go on air", "Tell us your age, sign and city: the same things their card says about you."],
  ["03", "Get the email", "The moment your twin shows up, you both hear from us. Confirm, then swap socials."],
];

export function Steps() {
  return (
    <ol className="steps">
      {STEPS.map(([n, title, text]) => (
        <li key={n}><span className="num">{n}</span><strong>{title}</strong><p>{text}</p></li>
      ))}
    </ol>
  );
}
