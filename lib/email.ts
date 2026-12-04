const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function renderEmail(lines: string[], link?: { href: string; label: string }) {
  return `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;background:#0b0d0b;color:#f3f1ea;padding:32px;font-size:15px;line-height:1.6">
<p style="color:#1ed760;letter-spacing:.12em;margin:0 0 20px">SPOT MY TWIN</p>
${lines.map((l) => `<p style="margin:0 0 14px">${esc(l)}</p>`).join("")}
${link ? `<p style="margin:24px 0"><a href="${link.href}" style="background:#1ed760;color:#0b0d0b;padding:13px 22px;border-radius:999px;text-decoration:none;font-weight:700">${esc(link.label)}</a></p>` : ""}
<p style="color:#8d918a;font-size:12px;margin-top:28px">Fan-made. Not affiliated with Spotify.</p></div>`;
}

/** Sends through Resend. Without an API key (local dev) the mail is printed instead. */
async function send(to: string, subject: string, lines: string[], link?: { href: string; label: string }) {
  const html = renderEmail(lines, link);
  const text = [...lines, link ? `${link.label}: ${link.href}` : ""].join("\n\n");
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.log(`\n[email -> ${to}] ${subject}\n${text}\n`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM || "Spot My Twin <onboarding@resend.dev>", to, subject, html, text }),
  });
  if (!res.ok) console.error("email failed", res.status, await res.text());
}

export const emailSignalPickedUp = (to: string, token: string, who: string) =>
  send(to, "We picked up a signal", [
    "Someone just started broadcasting, and their card describes you.",
    `They are ${who}.`,
    "If that sounds like your audio twin, confirm it. When you have both confirmed, you each get the other's email.",
  ], { href: `${siteUrl()}/s/${token}`, label: "See the signal" });

export const emailLocked = (to: string, token: string, otherEmail: string, otherInstagram: string | null) =>
  send(to, "Signal locked: meet your audio twin", [
    "You both confirmed. Your audio twin's email is:",
    otherEmail,
    ...(otherInstagram ? [`Instagram: @${otherInstagram}`] : []),
    "Say hi. Start with the song.",
  ], { href: `${siteUrl()}/s/${token}`, label: "Open your signal" });

export const emailYourLink = (to: string, token: string) =>
  send(to, "Your Spot My Twin link", [
    "This email already has a signal on air. Here is the link to it.",
  ], { href: `${siteUrl()}/s/${token}`, label: "Open your signal" });

const lastAlert = new Map<string, number>();

/** Tells the site owner (ALERT_EMAIL) that something broke. At most one mail per problem every 15 minutes. */
export async function alertOwner(problem: string, detail: unknown) {
  const to = process.env.ALERT_EMAIL;
  if (!to) return;
  const now = Date.now();
  if (now - (lastAlert.get(problem) ?? 0) < 15 * 60_000) return;
  lastAlert.set(problem, now);
  const text = detail instanceof Error ? detail.stack || detail.message : String(detail);
  try {
    await send(to, `Spot My Twin alert: ${problem}`, [
      `${problem} at ${new Date(now).toISOString()}.`,
      text.slice(0, 1500),
      "Further alerts for this problem are muted for 15 minutes. Full logs are in Vercel.",
    ]);
  } catch (err) {
    console.error("alert failed:", err);
  }
}
