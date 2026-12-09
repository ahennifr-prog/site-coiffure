import { addStamp, findCard, getLoyalty, removeStamp, useReward } from "@/lib/fidelite";
import { json, readJson, requireAdmin } from "@/lib/http";
import { syncWallet } from "@/lib/wallet";

/** action : « chercher », « tampon », « annuler » (dernier tampon) ou « recompense ». */
export async function POST(req: Request) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const body = await readJson(req);
  const code = typeof body?.code === "string" ? body.code : "";
  if (!code.trim()) return json({ ok: false, error: "introuvable" }, 404);
  const config = await getLoyalty();

  if (body?.action === "chercher") {
    const card = await findCard(code);
    return card ? json({ ok: true, card }) : json({ ok: false, error: "introuvable" }, 404);
  }
  if (body?.action === "annuler") {
    const card = await removeStamp(code);
    if (!card) return json({ ok: false, error: "introuvable" }, 404);
    await syncWallet(card, config);
    return json({ ok: true, card });
  }
  if (body?.action === "recompense") {
    const r = await useReward(code);
    if (r.ok) await syncWallet(r.card, config);
    return json(r, r.ok ? 200 : r.error === "introuvable" ? 404 : 409);
  }
  const r = await addStamp(code, { force: body?.force === true });
  if (r.ok) await syncWallet(r.card, config, { notifyReward: r.rewardReady });
  return json(r, r.ok ? 200 : r.error === "introuvable" ? 404 : 409);
}
