import { NextResponse } from "next/server";
import { findCardByToken, getLoyalty } from "@/lib/fidelite";
import { getConfig, track } from "@/lib/game";
import { json } from "@/lib/http";
import { refreshWalletClass, saveUrl, siteOrigin } from "@/lib/wallet";

/** Redirige vers Google Wallet avec la carte de la cliente, signée par le salon. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("t") ?? "";
  const card = await findCardByToken(token);
  if (!card) return json({ ok: false, error: "introuvable" }, 404);
  const [loyalty, game] = await Promise.all([getLoyalty(), getConfig()]);
  const url = saveUrl(card, loyalty, siteOrigin(req), game.bookingUrl);
  if (!url) return json({ ok: false, error: "wallet_non_configure" }, 503);
  await Promise.all([track("fid_wallet"), refreshWalletClass(siteOrigin(req))]);
  return NextResponse.redirect(url, { status: 303, headers: { "Cache-Control": "no-store" } });
}
