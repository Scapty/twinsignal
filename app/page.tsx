import Flow from "@/components/Flow";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const count = await store().countSignals().catch(() => 0);
  return <Flow count={count} />;
}
