import { getLoyalty, saveLoyalty } from "@/lib/fidelite";
import { json, readJson, requireAdmin } from "@/lib/http";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  return json({ ok: true, config: await getLoyalty() });
}

export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = await readJson(req);
  if (!body) return json({ ok: false, error: "invalid" }, 400);
  return json({ ok: true, config: await saveLoyalty(body) });
}
