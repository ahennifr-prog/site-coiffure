import { findCardByToken, getLoyalty, publicCard } from "@/lib/fidelite";
import { json } from "@/lib/http";
import { walletConfigured } from "@/lib/wallet";

/** État de la carte, relu régulièrement par la page de la cliente pour voir les tampons arriver. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  const card = await findCardByToken(token);
  if (!card) return json({ ok: false, error: "introuvable" }, 404);
  return json({ ok: true, card: publicCard(card, await getLoyalty()), wallet: walletConfigured() });
}
