import { store } from "@/lib/store";

export async function POST(req: Request) {
  const { token } = await req.json().catch(() => ({}));
  await store().deleteSignal(String(token ?? ""));
  return Response.json({ ok: true });
}
