import { searchCities } from "@/lib/cities";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q") ?? "";
  return Response.json(searchCities(q).map(({ name, cc }) => ({ name, cc })));
}
