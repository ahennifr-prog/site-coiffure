import { getLoyalty, listCards } from "@/lib/fidelite";
import { stats } from "@/lib/game";
import { json, requireAdmin } from "@/lib/http";
import { walletConfigured } from "@/lib/wallet";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const [cards, config, s] = await Promise.all([listCards(), getLoyalty(), stats(1)]);
  return json({ ok: true, cards, config, total: s.total, wallet: walletConfigured() });
}
