import { randomBytes } from "node:crypto";
import { parisDay } from "@/lib/dates";
import { track } from "@/lib/game";
import { normalizeFrenchPhone } from "@/lib/phone";
import { kv } from "@/lib/store";

/** Réglages de la carte de fidélité, modifiables dans l'espace gestion (onglet Fidélité). */
export interface LoyaltyConfig {
  active: boolean;
  /** Nombre de tampons pour obtenir la récompense. */
  stampsRequired: number;
  rewardName: string;
  rewardDetail: string;
  /** Un seul tampon par carte et par jour (évite les doubles validations). */
  oncePerDay: boolean;
  updatedAt: string | null;
}

export type CardEventType = "tampon" | "recompense" | "annulation";
export interface CardEvent {
  at: string;
  type: CardEventType;
}

export interface Card {
  /** Code court, lu dans le QR code ou tapé en caisse : FID-XXXXXX. */
  code: string;
  /** Jeton long et secret : adresse de la carte de la cliente (/carte/{token}). */
  token: string;
  firstName: string;
  phone: string;
  createdAt: string;
  /** Tampons de la carte en cours (remis à zéro quand la récompense est offerte). */
  stamps: number;
  totalStamps: number;
  rewardsUsed: number;
  lastStampDay: string | null;
  history: CardEvent[];
  consentText: string;
}

export const DEFAULT_LOYALTY: LoyaltyConfig = {
  active: true,
  stampsRequired: 10,
  rewardName: "Brushing offert",
  rewardDetail: "Un brushing offert lors de votre prochaine visite.",
  oncePerDay: true,
  updatedAt: null,
};

export const MIN_STAMPS = 3;
export const MAX_STAMPS = 20;
/** Les cartes sans activité depuis 2 ans sont supprimées automatiquement. */
export const CARD_TTL_DAYS = 730;
const TTL = CARD_TTL_DAYS * 86400;

const K = {
  config: "alia:fid:config",
  card: (code: string) => `alia:fid:card:${code}`,
  token: (token: string) => `alia:fid:token:${token}`,
  phone: (phone: string) => `alia:fid:phone:${phone}`,
  cards: "alia:fid:cards",
  rate: (ip: string) => `alia:fid:rl:${ip}`,
};

const str = (v: unknown, max: number, dflt = "") => (typeof v === "string" ? v.trim().slice(0, max) : dflt);

export function sanitizeLoyalty(input: unknown, base: LoyaltyConfig = DEFAULT_LOYALTY): LoyaltyConfig {
  const c = (input ?? {}) as Record<string, unknown>;
  const n = Number(c.stampsRequired);
  return {
    active: c.active === undefined ? base.active : c.active === true,
    stampsRequired: Number.isFinite(n) ? Math.min(MAX_STAMPS, Math.max(MIN_STAMPS, Math.round(n))) : base.stampsRequired,
    rewardName: str(c.rewardName, 40) || base.rewardName,
    rewardDetail: c.rewardDetail === undefined ? base.rewardDetail : str(c.rewardDetail, 160),
    oncePerDay: c.oncePerDay === undefined ? base.oncePerDay : c.oncePerDay === true,
    updatedAt: new Date().toISOString(),
  };
}

export async function getLoyalty(): Promise<LoyaltyConfig> {
  const c = await kv().get<LoyaltyConfig>(K.config);
  return c ? { ...sanitizeLoyalty(c, DEFAULT_LOYALTY), updatedAt: c.updatedAt } : DEFAULT_LOYALTY;
}

export async function saveLoyalty(input: unknown): Promise<LoyaltyConfig> {
  const next = sanitizeLoyalty(input, await getLoyalty());
  await kv().set(K.config, next);
  return next;
}

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export function newCardCode(rand: () => number = Math.random): string {
  let s = "";
  for (let i = 0; i < 6; i++) s += CODE_ALPHABET[Math.floor(rand() * CODE_ALPHABET.length)];
  return `FID-${s}`;
}

/** « fid-ab12cd », « FIDAB12CD », « ab12cd » → « FID-AB12CD ». Accepte aussi l'adresse complète de la carte. */
export function normalizeCardCode(input: string): string {
  const c = input.trim().toUpperCase().replace(/\s+/g, "");
  const m = c.match(/FID-?([2-9A-Z]{6})$/) ?? c.match(/^([2-9A-Z]{6})$/);
  return m ? `FID-${m[1]}` : c;
}

/** Ce que la cliente voit de sa carte : jamais son numéro de téléphone. */
export function publicCard(card: Card, config: LoyaltyConfig) {
  return {
    code: card.code,
    firstName: card.firstName,
    stamps: Math.min(card.stamps, config.stampsRequired),
    stampsRequired: config.stampsRequired,
    rewardReady: card.stamps >= config.stampsRequired,
    rewardName: config.rewardName,
    rewardDetail: config.rewardDetail,
    rewardsUsed: card.rewardsUsed,
    createdAt: card.createdAt,
  };
}
export type PublicCard = ReturnType<typeof publicCard>;

export type JoinResult =
  | { ok: true; already: boolean; card: Card }
  | { ok: false; error: "inactive" | "firstName" | "phone" | "consent" | "rate" | "autre_prenom" };

/** « Inès », « ines », « INES » sont le même prénom. */
export const samePerson = (a: string, b: string) => {
  const n = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z]/g, "");
  return n(a) === n(b);
};

export async function joinLoyalty(
  input: { firstName: unknown; phone: unknown; consent: unknown; consentText: unknown },
  ip: string,
  now = new Date(),
  rand: () => number = Math.random,
): Promise<JoinResult> {
  const config = await getLoyalty();
  if (!config.active) return { ok: false, error: "inactive" };
  const firstName = str(input.firstName, 40);
  if (!firstName) return { ok: false, error: "firstName" };
  const phone = typeof input.phone === "string" ? normalizeFrenchPhone(input.phone) : null;
  if (!phone) return { ok: false, error: "phone" };
  if (input.consent !== true) return { ok: false, error: "consent" };

  const store = kv();
  if ((await store.incr(K.rate(ip), 3600)) > 30) return { ok: false, error: "rate" };

  // Une seule carte par numéro : on renvoie la carte existante, seulement avec le même prénom
  // (un numéro seul ne suffit pas pour ouvrir la carte de quelqu'un d'autre).
  const existingCode = await store.get<string>(K.phone(phone));
  const existing = existingCode ? await store.get<Card>(K.card(existingCode)) : null;
  if (existing) return samePerson(existing.firstName, firstName) ? { ok: true, already: true, card: existing } : { ok: false, error: "autre_prenom" };

  let code = newCardCode(rand);
  for (let i = 0; i < 6 && !(await store.set(K.card(code), "reserve", { nx: true, ex: 60 })); i++) code = newCardCode(rand);

  if (!(await store.set(K.phone(phone), code, { nx: true, ex: TTL }))) {
    // Deux inscriptions simultanées avec le même numéro : on garde la première.
    await store.del(K.card(code));
    const other = await store.get<string>(K.phone(phone));
    const card = other ? await store.get<Card>(K.card(other)) : null;
    if (card) return samePerson(card.firstName, firstName) ? { ok: true, already: true, card } : { ok: false, error: "autre_prenom" };
    await store.set(K.phone(phone), code, { ex: TTL });
  }

  const card: Card = {
    code,
    token: randomBytes(18).toString("base64url"),
    firstName,
    phone,
    createdAt: now.toISOString(),
    stamps: 0,
    totalStamps: 0,
    rewardsUsed: 0,
    lastStampDay: null,
    history: [],
    consentText: str(input.consentText, 600),
  };
  await saveCard(card);
  await store.set(K.token(card.token), code, { ex: TTL });
  await store.zadd(K.cards, now.getTime(), code);
  await track("fid_cartes");
  return { ok: true, already: false, card };
}

/** Enregistre la carte et repousse sa suppression automatique (2 ans après la dernière activité). */
async function saveCard(card: Card) {
  const store = kv();
  await store.set(K.card(card.code), card, { ex: TTL });
  await Promise.all([store.expire(K.phone(card.phone), TTL), store.expire(K.token(card.token), TTL)]);
}

export async function findCard(code: string): Promise<Card | null> {
  const c = await kv().get<Card>(K.card(normalizeCardCode(code)));
  return c && typeof c === "object" ? c : null;
}

export async function findCardByToken(token: string): Promise<Card | null> {
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(token)) return null;
  const code = await kv().get<string>(K.token(token));
  return code ? findCard(code) : null;
}

const pushEvent = (card: Card, type: CardEventType, now: Date) => [{ at: now.toISOString(), type }, ...card.history].slice(0, 60);

export type StampResult =
  | { ok: true; card: Card; rewardReady: boolean }
  | { ok: false; error: "introuvable" | "deja_aujourdhui" | "complete"; card?: Card };

/** Ajoute un tampon. `force` passe outre la limite d'un tampon par jour (confirmation en caisse). */
export async function addStamp(code: string, opts: { force?: boolean } = {}, now = new Date()): Promise<StampResult> {
  const card = await findCard(code);
  if (!card) return { ok: false, error: "introuvable" };
  const config = await getLoyalty();
  if (card.stamps >= config.stampsRequired) return { ok: false, error: "complete", card };
  const today = parisDay(now);
  if (config.oncePerDay && card.lastStampDay === today && !opts.force) return { ok: false, error: "deja_aujourdhui", card };
  const next: Card = {
    ...card,
    stamps: card.stamps + 1,
    totalStamps: card.totalStamps + 1,
    lastStampDay: today,
    history: pushEvent(card, "tampon", now),
  };
  await saveCard(next);
  await track("fid_tampons");
  return { ok: true, card: next, rewardReady: next.stamps >= config.stampsRequired };
}

/** Retire le dernier tampon (erreur de validation). */
export async function removeStamp(code: string, now = new Date()): Promise<Card | null> {
  const card = await findCard(code);
  if (!card || card.stamps <= 0) return card;
  const next: Card = {
    ...card,
    stamps: card.stamps - 1,
    totalStamps: Math.max(0, card.totalStamps - 1),
    lastStampDay: null,
    history: pushEvent(card, "annulation", now),
  };
  await saveCard(next);
  await track("fid_tampons", -1);
  return next;
}

/** La cliente utilise sa récompense : la carte repart de zéro. */
export async function useReward(code: string, now = new Date()): Promise<{ ok: true; card: Card } | { ok: false; error: "introuvable" | "pas_pret"; card?: Card }> {
  const card = await findCard(code);
  if (!card) return { ok: false, error: "introuvable" };
  const config = await getLoyalty();
  if (card.stamps < config.stampsRequired) return { ok: false, error: "pas_pret", card };
  const next: Card = {
    ...card,
    stamps: card.stamps - config.stampsRequired,
    rewardsUsed: card.rewardsUsed + 1,
    history: pushEvent(card, "recompense", now),
  };
  await saveCard(next);
  await track("fid_recompenses");
  return { ok: true, card: next };
}

export async function listCards(limit = 1000): Promise<Card[]> {
  const codes = await kv().zrevrange(K.cards, 0, limit - 1);
  const cards = await kv().mget<Card>(codes.map(K.card));
  return cards.filter((c): c is Card => !!c && typeof c === "object");
}
