import { joinLoyalty } from "@/lib/fidelite";
import { clientIp, json, readJson } from "@/lib/http";

export async function POST(req: Request) {
  const body = await readJson(req);
  if (!body) return json({ ok: false, error: "invalid" }, 400);
  const r = await joinLoyalty(
    { firstName: body.firstName, phone: body.phone, consent: body.consent, consentText: body.consentText },
    clientIp(req),
  );
  if (!r.ok) return json(r, r.error === "rate" ? 429 : r.error === "inactive" ? 403 : r.error === "autre_prenom" ? 409 : 422);
  // La cliente ne reçoit que l'adresse secrète de sa carte.
  return json({ ok: true, already: r.already, token: r.card.token });
}
