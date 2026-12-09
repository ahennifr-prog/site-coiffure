import { createSign } from "node:crypto";
import { SALON } from "@/lib/config";
import type { Card, LoyaltyConfig } from "@/lib/fidelite";

/**
 * Carte Google Wallet (programme de fidélité).
 *
 * Variables Netlify :
 * - GOOGLE_WALLET_ISSUER_ID : identifiant d'émetteur (Google Pay & Wallet Console) ;
 * - GOOGLE_WALLET_SERVICE_ACCOUNT : contenu du fichier JSON de la clé du compte de service
 *   (tel quel, ou encodé en base64).
 * Sans ces variables, le bouton « Ajouter à Google Wallet » n'apparaît pas : la carte web fonctionne seule.
 */

interface ServiceAccount {
  client_email: string;
  private_key: string;
}

const API = "https://walletobjects.googleapis.com/walletobjects/v1";

function serviceAccount(): ServiceAccount | null {
  const raw = process.env.GOOGLE_WALLET_SERVICE_ACCOUNT?.trim();
  if (!raw) return null;
  try {
    const text = raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8");
    const sa = JSON.parse(text) as ServiceAccount;
    return sa.client_email && sa.private_key ? { ...sa, private_key: sa.private_key.replace(/\\n/g, "\n") } : null;
  } catch {
    return null;
  }
}

export function walletConfigured(): boolean {
  return !!process.env.GOOGLE_WALLET_ISSUER_ID?.trim() && !!serviceAccount();
}

const issuer = () => process.env.GOOGLE_WALLET_ISSUER_ID!.trim();
export const classId = () => `${issuer()}.alia_coiffure_fidelite`;
export const objectId = (card: Pick<Card, "code">) => `${issuer()}.alia-${card.code}`;

const b64url = (v: string | Buffer) => Buffer.from(v).toString("base64url");

export function signJwt(payload: Record<string, unknown>, privateKey: string): string {
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const body = b64url(JSON.stringify(payload));
  const sig = createSign("RSA-SHA256").update(`${head}.${body}`).sign(privateKey);
  return `${head}.${body}.${b64url(sig)}`;
}

/** Prune très sombre, assortie à la carte en ligne. */
const CARD_COLOR = "#1F1219";

const fr = (value: string) => ({ defaultValue: { language: "fr-FR", value } });

export function loyaltyClass(origin: string) {
  return {
    id: classId(),
    issuerName: SALON.name,
    programName: "Carte fidélité",
    programLogo: { sourceUri: { uri: `${origin}/wallet/logo.png` }, contentDescription: fr(SALON.name) },
    heroImage: { sourceUri: { uri: `${origin}/wallet/banniere-premium.png` }, contentDescription: fr(`${SALON.name}, ${SALON.city} : vos visites récompensées`) },
    hexBackgroundColor: CARD_COLOR,
    countryCode: "FR",
    reviewStatus: "UNDER_REVIEW",
    multipleDevicesAndHoldersAllowedStatus: "ONE_USER_ALL_DEVICES",
  };
}

/** Champs de la carte qui changent à chaque tampon. */
export function objectProgress(card: Card, config: LoyaltyConfig) {
  const stamps = Math.min(card.stamps, config.stampsRequired);
  const left = config.stampsRequired - stamps;
  return {
    loyaltyPoints: { label: "Mes tampons", balance: { string: `${stamps} sur ${config.stampsRequired}` } },
    secondaryLoyaltyPoints: {
      label: config.rewardName,
      balance: { string: left <= 0 ? "Prête !" : `Dans ${left} visite${left > 1 ? "s" : ""}` },
    },
    textModulesData: [
      {
        id: "recompense",
        header: left <= 0 ? `Votre récompense est prête : ${config.rewardName}` : `Votre prochaine récompense : ${config.rewardName}`,
        body: left <= 0
          ? "Montrez cette carte en caisse lors de votre prochaine visite pour en profiter."
          : `${config.rewardDetail ? `${config.rewardDetail} ` : ""}Encore ${left} visite${left > 1 ? "s" : ""} avant de l'obtenir.`,
      },
      {
        id: "comment",
        header: "Comment ça marche",
        body: `Montrez cette carte en caisse à chaque visite : le salon ajoute un tampon. Au bout de ${config.stampsRequired} tampons, la récompense est à vous. Votre carte se met à jour toute seule.`,
      },
    ],
  };
}

export function loyaltyObject(card: Card, config: LoyaltyConfig, origin: string, bookingUrl: string) {
  return {
    id: objectId(card),
    classId: classId(),
    state: "ACTIVE",
    accountId: card.code,
    accountName: card.firstName,
    barcode: { type: "QR_CODE", value: card.code, alternateText: card.code },
    ...objectProgress(card, config),
    linksModuleData: {
      uris: [
        { id: "carte", uri: `${origin}/carte/${card.token}`, description: "Ma carte en ligne" },
        { id: "rdv", uri: bookingUrl, description: "Prendre rendez-vous" },
        { id: "tel", uri: SALON.phoneHref, description: `Appeler le salon (${SALON.phone})` },
      ],
    },
  };
}

/** Lien « Ajouter à Google Wallet » : la carte (et le programme, la première fois) sont créés à l'ajout. */
export function saveUrl(card: Card, config: LoyaltyConfig, origin: string, bookingUrl: string): string | null {
  const sa = serviceAccount();
  if (!sa || !walletConfigured()) return null;
  const jwt = signJwt(
    {
      iss: sa.client_email,
      aud: "google",
      typ: "savetowallet",
      iat: Math.floor(Date.now() / 1000),
      origins: [origin],
      payload: { loyaltyClasses: [loyaltyClass(origin)], loyaltyObjects: [loyaltyObject(card, config, origin, bookingUrl)] },
    },
    sa.private_key,
  );
  return `https://pay.google.com/gp/v/save/${jwt}`;
}

let cachedToken: { value: string; exp: number } | null = null;

async function accessToken(sa: ServiceAccount): Promise<string> {
  if (cachedToken && cachedToken.exp > Date.now() + 60_000) return cachedToken.value;
  const now = Math.floor(Date.now() / 1000);
  const assertion = signJwt(
    { iss: sa.client_email, scope: "https://www.googleapis.com/auth/wallet_object.issuer", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 },
    sa.private_key,
  );
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
    signal: AbortSignal.timeout(5000),
  });
  if (!res.ok) throw new Error(`Google OAuth ${res.status}`);
  const data = (await res.json()) as { access_token: string; expires_in: number };
  cachedToken = { value: data.access_token, exp: Date.now() + data.expires_in * 1000 };
  return data.access_token;
}

/**
 * Met à jour la carte dans le Wallet de la cliente après un tampon ou une récompense.
 * Sans effet si Google Wallet n'est pas configuré ou si la cliente n'a pas ajouté sa carte.
 * Une notification est envoyée quand la récompense devient disponible.
 */
export async function syncWallet(card: Card, config: LoyaltyConfig, opts: { notifyReward?: boolean } = {}): Promise<"ok" | "absent" | "off" | "erreur"> {
  const sa = serviceAccount();
  if (!sa || !walletConfigured()) return "off";
  try {
    const token = await accessToken(sa);
    const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
    const url = `${API}/loyaltyObject/${encodeURIComponent(objectId(card))}`;
    const res = await fetch(url, { method: "PATCH", headers, body: JSON.stringify(objectProgress(card, config)), signal: AbortSignal.timeout(5000) });
    if (res.status === 404) return "absent";
    if (!res.ok) throw new Error(`Google Wallet ${res.status} ${await res.text()}`);
    if (opts.notifyReward) {
      await fetch(`${url}/addMessage`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          message: {
            id: `recompense-${Date.now()}`,
            header: "Votre récompense vous attend",
            body: `${config.rewardName} : montrez votre carte lors de votre prochaine visite chez ${SALON.name}.`,
            messageType: "TEXT_AND_NOTIFY",
          },
        }),
        signal: AbortSignal.timeout(5000),
      });
    }
    return "ok";
  } catch (e) {
    console.error("Mise à jour Google Wallet impossible", e);
    return "erreur";
  }
}

let classRefreshed = false;

/**
 * Applique le visuel actuel (bannière, logo, couleur, noms) au programme déjà enregistré chez Google.
 * Le lien « Ajouter à Google Wallet » ne crée le programme que la première fois : sans cette mise à jour,
 * un nouveau visuel ne serait jamais pris en compte. Une fois par démarrage du serveur suffit.
 */
export async function refreshWalletClass(origin: string): Promise<void> {
  const sa = serviceAccount();
  if (classRefreshed || !sa || !walletConfigured()) return;
  classRefreshed = true;
  try {
    const token = await accessToken(sa);
    const { id: _id, reviewStatus: _r, multipleDevicesAndHoldersAllowedStatus: _m, countryCode: _c, ...visual } = loyaltyClass(origin);
    const res = await fetch(`${API}/loyaltyClass/${encodeURIComponent(classId())}`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(visual),
      signal: AbortSignal.timeout(5000),
    });
    // 404 : le programme n'existe pas encore, il sera créé au premier ajout.
    if (!res.ok && res.status !== 404) throw new Error(`Google Wallet ${res.status} ${await res.text()}`);
  } catch (e) {
    classRefreshed = false;
    console.error("Mise à jour du visuel Google Wallet impossible", e);
  }
}

/** Adresse publique du site : celle de Netlify en production, sinon celle de la requête. */
export function siteOrigin(req?: Request): string {
  if (req) {
    const u = new URL(req.url);
    const host = req.headers.get("x-forwarded-host") ?? u.host;
    const proto = req.headers.get("x-forwarded-proto") ?? u.protocol.replace(":", "");
    return `${proto}://${host}`;
  }
  return (process.env.URL ?? "http://localhost:3000").replace(/\/$/, "");
}
