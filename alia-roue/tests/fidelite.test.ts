import { createVerify, generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  addStamp,
  DEFAULT_LOYALTY,
  findCard,
  findCardByToken,
  getLoyalty,
  joinLoyalty,
  listCards,
  normalizeCardCode,
  publicCard,
  removeStamp,
  sanitizeLoyalty,
  saveLoyalty,
  useReward,
} from "@/lib/fidelite";
import { stats } from "@/lib/game";
import { MemoryKV, setKV } from "@/lib/store";
import { objectProgress, saveUrl, signJwt, syncWallet, walletConfigured } from "@/lib/wallet";

const input = { firstName: "Inès", phone: "06 12 34 56 78", consent: true, consentText: "J'accepte" };
const day = (d: string) => new Date(`${d}T10:00:00Z`);

beforeEach(() => setKV(new MemoryKV()));

async function newCard() {
  const r = await joinLoyalty(input, "1.1.1.1");
  if (!r.ok) throw new Error(r.error);
  return r.card;
}

describe("réglages de la carte", () => {
  it("bornes le nombre de tampons entre 3 et 20 et garde un nom de récompense", () => {
    expect(sanitizeLoyalty({ stampsRequired: 1 }).stampsRequired).toBe(3);
    expect(sanitizeLoyalty({ stampsRequired: 99 }).stampsRequired).toBe(20);
    expect(sanitizeLoyalty({ rewardName: "  " }).rewardName).toBe(DEFAULT_LOYALTY.rewardName);
  });
  it("saveLoyalty persiste", async () => {
    await saveLoyalty({ stampsRequired: 5, rewardName: "Soin offert" });
    const c = await getLoyalty();
    expect(c.stampsRequired).toBe(5);
    expect(c.rewardName).toBe("Soin offert");
  });
});

describe("inscription", () => {
  it("crée une carte avec un code court et une adresse secrète", async () => {
    const card = await newCard();
    expect(card.code).toMatch(/^FID-[2-9A-HJKMNP-Z]{6}$/);
    expect(card.token.length).toBeGreaterThanOrEqual(20);
    expect(card.phone).toBe("+33612345678");
    expect((await findCardByToken(card.token))?.code).toBe(card.code);
    expect((await stats(1)).total.fid_cartes).toBe(1);
  });
  it("une seule carte par numéro : renvoie la même", async () => {
    const a = await newCard();
    const b = await joinLoyalty({ ...input, phone: "+33 6 12 34 56 78" }, "1.1.1.1");
    expect(b.ok && b.already && b.card.code === a.code).toBe(true);
    expect((await listCards()).length).toBe(1);
  });
  it("refuse sans prénom, numéro valide ou consentement, et quand la carte est en pause", async () => {
    expect(await joinLoyalty({ ...input, firstName: "" }, "ip")).toEqual({ ok: false, error: "firstName" });
    expect(await joinLoyalty({ ...input, phone: "12" }, "ip")).toEqual({ ok: false, error: "phone" });
    expect(await joinLoyalty({ ...input, consent: false }, "ip")).toEqual({ ok: false, error: "consent" });
    await saveLoyalty({ active: false });
    expect(await joinLoyalty(input, "ip")).toEqual({ ok: false, error: "inactive" });
  });
  it("la carte publique ne contient pas le téléphone", async () => {
    const card = await newCard();
    expect(JSON.stringify(publicCard(card, DEFAULT_LOYALTY))).not.toContain("612345678");
  });
  it("adresse invalide : aucune carte", async () => {
    expect(await findCardByToken("../../etc")).toBeNull();
  });
});

describe("tampons et récompense", () => {
  it("lit le code scanné ou tapé de plusieurs façons", () => {
    expect(normalizeCardCode(" fid-ab23cd ")).toBe("FID-AB23CD");
    expect(normalizeCardCode("FIDAB23CD")).toBe("FID-AB23CD");
    expect(normalizeCardCode("ab23cd")).toBe("FID-AB23CD");
  });
  it("un tampon par jour, sauf confirmation", async () => {
    const card = await newCard();
    expect((await addStamp(card.code, {}, day("2026-12-01"))).ok).toBe(true);
    const twice = await addStamp(card.code, {}, day("2026-12-01"));
    expect(twice.ok).toBe(false);
    if (!twice.ok) expect(twice.error).toBe("deja_aujourdhui");
    expect((await addStamp(card.code, { force: true }, day("2026-12-01"))).ok).toBe(true);
    expect((await addStamp(card.code, {}, day("2026-12-02"))).ok).toBe(true);
    expect((await findCard(card.code))?.stamps).toBe(3);
  });
  it("carte complète, récompense offerte, la carte repart de zéro", async () => {
    await saveLoyalty({ stampsRequired: 3 });
    const card = await newCard();
    for (const d of ["2026-12-01", "2026-12-02"]) expect((await addStamp(card.code, {}, day(d))).ok).toBe(true);
    expect((await useReward(card.code)).ok).toBe(false);
    const last = await addStamp(card.code, {}, day("2026-12-03"));
    expect(last.ok && last.rewardReady).toBe(true);
    const full = await addStamp(card.code, {}, day("2026-12-04"));
    expect(!full.ok && full.error).toBe("complete");
    const r = await useReward(card.code);
    expect(r.ok).toBe(true);
    const after = await findCard(card.code);
    expect(after?.stamps).toBe(0);
    expect(after?.totalStamps).toBe(3);
    expect(after?.rewardsUsed).toBe(1);
    expect(after?.history[0].type).toBe("recompense");
    expect((await stats(1)).total.fid_recompenses).toBe(1);
  });
  it("retirer le dernier tampon en cas d'erreur", async () => {
    const card = await newCard();
    await addStamp(card.code, {}, day("2026-12-01"));
    const c = await removeStamp(card.code);
    expect(c?.stamps).toBe(0);
    expect((await stats(1)).total.fid_tampons).toBe(0);
    // Le tampon du jour peut être remis après l'annulation.
    expect((await addStamp(card.code, {}, day("2026-12-01"))).ok).toBe(true);
  });
  it("carte inconnue", async () => {
    expect(await addStamp("FID-ZZZZZZ")).toEqual({ ok: false, error: "introuvable" });
  });
});

describe("Google Wallet", () => {
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const pem = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

  afterEach(() => {
    delete process.env.GOOGLE_WALLET_ISSUER_ID;
    delete process.env.GOOGLE_WALLET_SERVICE_ACCOUNT;
  });

  it("désactivé sans variables : pas de lien, pas d'appel", async () => {
    const card = await newCard();
    expect(walletConfigured()).toBe(false);
    expect(saveUrl(card, DEFAULT_LOYALTY, "https://exemple.fr", "https://rdv")).toBeNull();
    expect(await syncWallet(card, DEFAULT_LOYALTY)).toBe("off");
  });

  it("signe un lien d'ajout valide (RS256) avec la carte et le programme", async () => {
    process.env.GOOGLE_WALLET_ISSUER_ID = "3388000000012345678";
    // Clé collée telle quelle depuis le fichier JSON (avec des \n échappés), puis en base64.
    const json = JSON.stringify({ client_email: "wallet@alia.iam.gserviceaccount.com", private_key: pem });
    for (const value of [json, Buffer.from(json).toString("base64")]) {
      process.env.GOOGLE_WALLET_SERVICE_ACCOUNT = value;
      expect(walletConfigured()).toBe(true);
      const card = await newCard();
      const url = saveUrl(card, DEFAULT_LOYALTY, "https://jeu.exemple.fr", "https://rdv.exemple.fr")!;
      expect(url.startsWith("https://pay.google.com/gp/v/save/")).toBe(true);
      const jwt = url.split("/").pop()!;
      const [h, b, s] = jwt.split(".");
      expect(createVerify("RSA-SHA256").update(`${h}.${b}`).verify(publicKey, Buffer.from(s, "base64url"))).toBe(true);
      const payload = JSON.parse(Buffer.from(b, "base64url").toString());
      expect(payload.aud).toBe("google");
      expect(payload.typ).toBe("savetowallet");
      const obj = payload.payload.loyaltyObjects[0];
      expect(obj.id).toBe(`3388000000012345678.alia-${card.code}`);
      expect(obj.classId).toBe("3388000000012345678.alia_coiffure_fidelite");
      expect(obj.barcode.value).toBe(card.code);
      expect(obj.loyaltyPoints.balance.string).toBe(`0 sur ${DEFAULT_LOYALTY.stampsRequired}`);
      expect(obj.linksModuleData.uris[0].uri).toBe(`https://jeu.exemple.fr/carte/${card.token}`);
      expect(JSON.stringify(payload)).not.toContain("612345678");
      expect(payload.payload.loyaltyClasses[0].programLogo.sourceUri.uri).toBe("https://jeu.exemple.fr/wallet/logo.png");
      expect(payload.payload.loyaltyClasses[0].heroImage.sourceUri.uri).toBe("https://jeu.exemple.fr/wallet/banniere-premium.png");
      setKV(new MemoryKV());
    }
  });

  it("texte de progression de la carte Wallet", async () => {
    const card = await newCard();
    const p = objectProgress({ ...card, stamps: 9 }, DEFAULT_LOYALTY);
    expect(p.loyaltyPoints.balance.string).toBe("9 sur 10");
    expect(p.secondaryLoyaltyPoints.label).toBe(DEFAULT_LOYALTY.rewardName);
    expect(p.secondaryLoyaltyPoints.balance.string).toBe("Dans 1 visite");
    expect(p.textModulesData[0].header).toBe(`Votre prochaine récompense : ${DEFAULT_LOYALTY.rewardName}`);
    const ready = objectProgress({ ...card, stamps: 10 }, DEFAULT_LOYALTY);
    expect(ready.secondaryLoyaltyPoints.balance.string).toBe("Prête !");
    expect(ready.textModulesData[0].header).toBe(`Votre récompense est prête : ${DEFAULT_LOYALTY.rewardName}`);
  });

  it("signJwt produit trois parties en base64url", () => {
    expect(signJwt({ a: 1 }, pem).split(".")).toHaveLength(3);
  });
});

describe("protection des cartes", () => {
  it("le même numéro avec un autre prénom n'ouvre pas la carte", async () => {
    const card = await newCard();
    expect(await joinLoyalty({ ...input, firstName: "Sarah" }, "ip")).toEqual({ ok: false, error: "autre_prenom" });
    const again = await joinLoyalty({ ...input, firstName: " INES " }, "ip");
    expect(again.ok && again.already && again.card.code === card.code).toBe(true);
  });
});
