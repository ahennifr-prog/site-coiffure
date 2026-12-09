import { getLoyalty, listCards } from "@/lib/fidelite";
import { requireAdmin } from "@/lib/http";
import { displayPhone } from "@/lib/phone";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  const [cards, config] = await Promise.all([listCards(5000), getLoyalty()]);
  const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const rows = [
    ["Inscrite le", "Prénom", "Téléphone", "Carte", "Tampons actuels", "Tampons au total", "Récompenses offertes", "Récompense prête", "Dernier tampon"],
    ...cards.map((c) => [
      c.createdAt.slice(0, 10),
      c.firstName,
      displayPhone(c.phone),
      c.code,
      String(Math.min(c.stamps, config.stampsRequired)),
      String(c.totalStamps),
      String(c.rewardsUsed),
      c.stamps >= config.stampsRequired ? "Oui" : "Non",
      c.lastStampDay ?? "",
    ]),
  ];
  const csv = "﻿" + rows.map((r) => r.map((c) => esc(String(c))).join(";")).join("\r\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="alia-fidelite.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
