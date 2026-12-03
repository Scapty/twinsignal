import { emailLocked } from "@/lib/email";
import { store } from "@/lib/store";

export async function POST(req: Request) {
  const { token, matchId } = await req.json().catch(() => ({}));
  const db = store();
  const me = await db.getSignalByToken(String(token ?? ""));
  const match = me && (await db.getMatch(String(matchId ?? "")));
  if (!me || !match || (match.a_id !== me.id && match.b_id !== me.id))
    return Response.json({ error: "Not found" }, { status: 404 });

  const side = match.a_id === me.id ? "a" : "b";
  if (match[`${side}_confirmed`]) return Response.json({ ok: true });
  const updated = await db.confirmMatch(match.id, side);
  if (updated.a_confirmed && updated.b_confirmed) {
    const [other] = await db.getSignalsByIds([side === "a" ? match.b_id : match.a_id]);
    if (other) await Promise.all([emailLocked(me.email, me.token, other.email, other.instagram), emailLocked(other.email, other.token, me.email, me.instagram)]);
  }
  return Response.json({ ok: true });
}
