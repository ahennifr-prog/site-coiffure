"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Camera, Check, Crown, Download, Gift, LoaderCircle, RotateCcw, Save, Search, Stamp, Wallet } from "lucide-react";
import { formatDateTime, formatDay, parisDay } from "@/lib/dates";
import type { Card, LoyaltyConfig } from "@/lib/fidelite";
import { displayPhone } from "@/lib/phone";
import { Stamps } from "@/components/fidelite/Stamps";
import { Scanner } from "./Scanner";
import { api } from "./api";

type Data = { cards: Card[]; config: LoyaltyConfig; total: Record<string, number>; wallet: boolean };
type Message = { tone: "ok" | "err"; text: string } | null;

const EVENT_LABEL = { tampon: "Tampon", recompense: "Récompense offerte", annulation: "Tampon annulé" } as const;

function Stat({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl p-4 ring-1 ${accent ? "bg-framboise/15 ring-framboise/40" : "bg-anthracite ring-trait"}`}>
      <p className="text-xs font-semibold text-gris">{label}</p>
      <p className="tabular mt-1 font-display text-3xl">{value}</p>
      {hint ? <p className="mt-1 text-xs text-argent">{hint}</p> : null}
    </div>
  );
}

export function Fidelite() {
  const [data, setData] = useState<Data | null>(null);
  const [code, setCode] = useState("");
  const [found, setFound] = useState<Card | null>(null);
  const [message, setMessage] = useState<Message>(null);
  const [confirmToday, setConfirmToday] = useState(false);
  const [busy, setBusy] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [query, setQuery] = useState("");
  const [form, setForm] = useState<LoyaltyConfig | null>(null);
  const [saved, setSaved] = useState<Message>(null);

  const load = useCallback(async () => {
    const r = await api<Data>("/api/admin/fidelite/cartes");
    if (r.ok) {
      setData(r);
      setForm((f) => f ?? r.config);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const required = data?.config.stampsRequired ?? 10;

  function show(card: Card) {
    setFound(card);
    setConfirmToday(false);
    setData((d) => (d ? { ...d, cards: d.cards.some((c) => c.code === card.code) ? d.cards.map((c) => (c.code === card.code ? card : c)) : [card, ...d.cards] } : d));
  }

  async function lookup(value: string) {
    if (!value.trim()) return;
    setBusy(true);
    setMessage(null);
    const r = await api<{ card?: Card }>("/api/admin/fidelite/tampon", { method: "POST", body: JSON.stringify({ code: value, action: "chercher" }) });
    setBusy(false);
    if (r.ok && r.card) {
      show(r.card);
      setCode(r.card.code);
    } else {
      setFound(null);
      setMessage({ tone: "err", text: "Aucune carte ne correspond à ce code." });
    }
  }

  const onScan = useCallback((text: string) => {
    setScanning(false);
    lookup(text);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const closeScan = useCallback(() => setScanning(false), []);

  async function act(card: Card, action: "tampon" | "annuler" | "recompense", force = false) {
    setBusy(true);
    setMessage(null);
    const r = await api<{ card?: Card; rewardReady?: boolean }>("/api/admin/fidelite/tampon", {
      method: "POST",
      body: JSON.stringify({ code: card.code, action, force }),
    });
    setBusy(false);
    if (r.card) show(r.card);
    if (r.ok && r.card) {
      navigator.vibrate?.(40);
      const n = Math.min(r.card.stamps, required);
      setMessage({
        tone: "ok",
        text:
          action === "tampon"
            ? r.rewardReady
              ? `Tampon ajouté. Carte complète : ${card.firstName} a gagné sa récompense !`
              : `Tampon ajouté pour ${card.firstName} : ${n} sur ${required}.`
            : action === "recompense"
              ? `Récompense offerte à ${card.firstName}. Sa nouvelle carte commence.`
              : "Dernier tampon annulé.",
      });
      load();
    } else if (r.error === "deja_aujourdhui") {
      setConfirmToday(true);
    } else {
      const texts: Record<string, string> = {
        complete: "La carte est complète : offrez d'abord la récompense.",
        pas_pret: "La carte n'est pas encore complète.",
        introuvable: "Carte introuvable.",
      };
      setMessage({ tone: "err", text: texts[r.error ?? ""] ?? "L'opération a échoué." });
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    if (!form) return;
    setSaved(null);
    const r = await api<{ config: LoyaltyConfig }>("/api/admin/fidelite/config", { method: "POST", body: JSON.stringify(form) });
    if (r.ok) {
      setForm(r.config);
      setSaved({ tone: "ok", text: "Réglages enregistrés. Les cartes affichent le nouveau nombre de tampons." });
      load();
    } else setSaved({ tone: "err", text: "L'enregistrement a échoué." });
  }

  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase().replace(/\s/g, "");
    const list = q ? data.cards.filter((c) => `${c.firstName}${c.phone}${displayPhone(c.phone)}${c.code}`.toLowerCase().replace(/\s/g, "").includes(q)) : data.cards;
    return list.slice(0, q ? 100 : 30);
  }, [data, query]);

  if (!data || !form) return <p className="text-gris">Chargement de la fidélité…</p>;

  const t = data.total;
  const cards = data.cards;
  const fideles = cards.filter((c) => c.totalStamps >= 2).length;
  const pretes = cards.filter((c) => c.stamps >= required).length;
  const today = parisDay();

  return (
    <div className="space-y-6">
      {scanning ? <Scanner onResult={onScan} onClose={closeScan} /> : null}

      <section className="rounded-xl bg-anthracite p-5 ring-1 ring-trait sm:p-6">
        <h2 className="font-display text-2xl">Ajouter un tampon</h2>
        <p className="mt-1 text-sm text-argent">Scannez la carte de la cliente (Google Wallet ou écran de son téléphone), ou tapez son code.</p>
        <button
          type="button"
          onClick={() => setScanning(true)}
          className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-framboise px-6 text-lg font-semibold text-white hover:bg-framboise-fonce"
        >
          <Camera aria-hidden size={22} /> Scanner la carte
        </button>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            lookup(code);
          }}
          className="mt-3 flex gap-2"
        >
          <label htmlFor="code-fid" className="sr-only">
            Code de la carte
          </label>
          <input
            id="code-fid"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="FID-XXXXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            className="tabular min-h-13 min-w-0 flex-1 rounded-lg bg-noir px-4 font-mono text-xl tracking-wider ring-1 ring-trait outline-none focus:ring-2 focus:ring-rose"
          />
          <button type="submit" disabled={busy} aria-label="Chercher la carte" className="inline-flex min-h-13 items-center gap-2 rounded-lg bg-noir px-5 font-semibold ring-1 ring-trait disabled:opacity-60">
            {busy ? <LoaderCircle aria-hidden size={18} className="animate-spin" /> : <Search aria-hidden size={18} />}
            <span className="hidden sm:inline">Chercher</span>
          </button>
        </form>

        {message ? (
          <p role="status" className={`mt-4 rounded-lg p-3 text-sm font-semibold ${message.tone === "ok" ? "bg-vert/15 text-vert" : "bg-alerte/15 text-alerte"}`}>
            {message.text}
          </p>
        ) : null}

        {found ? (
          <div className="pop-in mt-4 rounded-lg bg-noir p-4 ring-1 ring-trait">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-display text-2xl">{found.firstName}</p>
                <p className="mt-1 text-sm text-argent">
                  {displayPhone(found.phone)} · <span className="font-mono">{found.code}</span>
                </p>
                <p className="mt-1 text-xs text-gris">
                  Carte créée le {formatDay(found.createdAt.slice(0, 10))} · {found.totalStamps} visite{found.totalStamps > 1 ? "s" : ""} au total
                  {found.rewardsUsed > 0 ? ` · ${found.rewardsUsed} récompense${found.rewardsUsed > 1 ? "s" : ""} offerte${found.rewardsUsed > 1 ? "s" : ""}` : ""}
                </p>
              </div>
              <span className="tabular shrink-0 rounded-full bg-framboise/15 px-3 py-1 text-sm font-semibold text-rose">
                {Math.min(found.stamps, required)} / {required}
              </span>
            </div>
            <div className="mt-4">
              <Stamps stamps={Math.min(found.stamps, required)} total={required} size="sm" />
            </div>

            {confirmToday ? (
              <div role="alert" className="mt-4 rounded-lg bg-lilas/15 p-3 text-sm text-lilas">
                <p className="font-semibold">Un tampon a déjà été ajouté aujourd&apos;hui sur cette carte.</p>
                <p className="mt-1 text-argent">Deuxième prestation dans la journée ? Vous pouvez quand même en ajouter un.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => act(found, "tampon", true)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-lilas px-4 font-semibold text-noir">
                    <Stamp aria-hidden size={16} /> Ajouter quand même
                  </button>
                  <button type="button" onClick={() => setConfirmToday(false)} className="inline-flex min-h-11 items-center rounded-full px-4 font-semibold text-argent ring-1 ring-trait">
                    Annuler
                  </button>
                </div>
              </div>
            ) : found.stamps >= required ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => act(found, "recompense")}
                className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-vert px-5 font-semibold text-noir disabled:opacity-60"
              >
                <Gift aria-hidden size={20} /> Offrir la récompense : {data.config.rewardName}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => act(found, "tampon")}
                className="mt-4 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-vert px-5 text-base font-semibold whitespace-nowrap text-noir disabled:opacity-60 min-[360px]:text-lg"
              >
                <Check aria-hidden size={22} strokeWidth={3} /> Ajouter un tampon
              </button>
            )}
            {found.stamps > 0 && !confirmToday ? (
              <button type="button" disabled={busy} onClick={() => act(found, "annuler")} className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-argent underline underline-offset-4">
                <RotateCcw aria-hidden size={16} /> Retirer le dernier tampon (erreur)
              </button>
            ) : null}
            {found.history.length > 0 ? (
              <details className="mt-3 text-sm text-argent">
                <summary className="min-h-11 cursor-pointer py-2 font-semibold">Historique</summary>
                <ul className="space-y-1 pb-1">
                  {found.history.slice(0, 15).map((h) => (
                    <li key={h.at + h.type} className="flex justify-between gap-3 text-xs">
                      <span>{EVENT_LABEL[h.type]}</span>
                      <span className="tabular text-gris">{formatDateTime(h.at)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ) : null}
          </div>
        ) : null}
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Cartes créées" value={String(cards.length)} hint={`${t.fid_visites ?? 0} visites de la page d'inscription`} />
        <Stat label="Clientes revenues" value={String(fideles)} hint="Au moins 2 tampons" accent />
        <Stat label="Tampons donnés" value={String(t.fid_tampons ?? 0)} hint="Une visite = un tampon" />
        <Stat label="Récompenses" value={`${t.fid_recompenses ?? 0}`} hint={`offertes · ${pretes} carte${pretes > 1 ? "s" : ""} complète${pretes > 1 ? "s" : ""} en attente`} accent />
      </div>

      <section className="rounded-xl bg-anthracite p-5 ring-1 ring-trait sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Clientes fidèles</h2>
          <div className="flex gap-2">
            <button type="button" onClick={load} className="inline-flex min-h-11 items-center gap-1.5 text-sm text-argent">
              <RotateCcw aria-hidden size={14} /> Actualiser
            </button>
            <a href="/api/admin/fidelite/export" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-noir px-4 text-sm font-semibold ring-1 ring-trait">
              <Download aria-hidden size={16} /> Excel
            </a>
          </div>
        </div>
        <label htmlFor="recherche-fid" className="sr-only">
          Rechercher par prénom, téléphone ou code
        </label>
        <input
          id="recherche-fid"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher : prénom, téléphone ou code"
          className="mt-3 min-h-12 w-full rounded-lg bg-noir px-4 ring-1 ring-trait outline-none focus:ring-2 focus:ring-rose"
        />
        {filtered.length === 0 ? (
          <p className="mt-4 text-sm text-gris">{cards.length === 0 ? "Aucune carte pour l'instant. Les clientes inscrites apparaîtront ici." : "Aucun résultat."}</p>
        ) : (
          <ul className="mt-3 divide-y divide-trait">
            {filtered.map((c) => (
              <li key={c.code}>
                <button
                  type="button"
                  onClick={() => {
                    show(c);
                    setCode(c.code);
                    setMessage(null);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className="flex w-full items-center gap-3 py-3 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">
                      {c.stamps >= required ? <Crown aria-label="Récompense prête" size={14} className="mr-1 inline text-rose" /> : null}
                      {c.firstName}
                    </p>
                    <p className="truncate text-xs text-gris">
                      {displayPhone(c.phone)} · <span className="font-mono">{c.code}</span>
                      {c.lastStampDay ? ` · dernier passage ${c.lastStampDay === today ? "aujourd'hui" : formatDay(c.lastStampDay)}` : ""}
                    </p>
                  </div>
                  <span className={`tabular shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${c.stamps >= required ? "bg-vert/15 text-vert" : "bg-white/10 text-argent"}`}>
                    {Math.min(c.stamps, required)} / {required}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={saveSettings} className="rounded-xl bg-anthracite p-5 ring-1 ring-trait sm:p-6">
        <h2 className="font-display text-2xl">Réglages de la carte</h2>
        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <label className="flex items-center gap-3 sm:col-span-2">
            <input type="checkbox" checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-5 w-5 accent-framboise" />
            <span className="font-semibold">Inscriptions ouvertes</span>
          </label>
          <div>
            <label htmlFor="nb-tampons" className="block text-sm font-semibold">
              Tampons pour la récompense : <span className="tabular text-rose">{form.stampsRequired}</span>
            </label>
            <input
              id="nb-tampons"
              type="range"
              min={3}
              max={20}
              value={form.stampsRequired}
              onChange={(e) => setForm({ ...form, stampsRequired: Number(e.target.value) })}
              className="range mt-1"
              style={{ ["--fill" as string]: `${((form.stampsRequired - 3) / 17) * 100}%` }}
            />
          </div>
          <div>
            <label htmlFor="recompense" className="block text-sm font-semibold">
              Récompense
            </label>
            <input
              id="recompense"
              value={form.rewardName}
              maxLength={40}
              onChange={(e) => setForm({ ...form, rewardName: e.target.value })}
              className="mt-1.5 min-h-12 w-full rounded-lg bg-noir px-4 ring-1 ring-trait outline-none focus:ring-2 focus:ring-rose"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="precision" className="block text-sm font-semibold">
              Précision (affichée sur la carte)
            </label>
            <input
              id="precision"
              value={form.rewardDetail}
              maxLength={160}
              onChange={(e) => setForm({ ...form, rewardDetail: e.target.value })}
              className="mt-1.5 min-h-12 w-full rounded-lg bg-noir px-4 ring-1 ring-trait outline-none focus:ring-2 focus:ring-rose"
            />
          </div>
          <label className="flex items-start gap-3 sm:col-span-2">
            <input type="checkbox" checked={form.oncePerDay} onChange={(e) => setForm({ ...form, oncePerDay: e.target.checked })} className="mt-0.5 h-5 w-5 accent-framboise" />
            <span>
              <span className="font-semibold">Un tampon par jour maximum</span>
              <span className="block text-sm text-gris">Évite les doubles tampons par erreur. Un second tampon reste possible après confirmation.</span>
            </span>
          </label>
        </div>
        {saved ? (
          <p role="status" className={`mt-4 rounded-lg p-3 text-sm font-semibold ${saved.tone === "ok" ? "bg-vert/15 text-vert" : "bg-alerte/15 text-alerte"}`}>
            {saved.text}
          </p>
        ) : null}
        <button type="submit" className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-framboise px-6 font-semibold text-white hover:bg-framboise-fonce">
          <Save aria-hidden size={18} /> Enregistrer
        </button>
      </form>

      <section className="rounded-xl bg-anthracite p-5 ring-1 ring-trait sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-xl">
          <Wallet aria-hidden size={20} /> Google Wallet
        </h2>
        {data.wallet ? (
          <p className="mt-2 text-sm text-vert">
            Activé. Les clientes Android voient « Ajouter à Google Wallet » ; leur carte se met à jour à chaque tampon ({t.fid_wallet ?? 0} ajout{(t.fid_wallet ?? 0) > 1 ? "s" : ""} demandé{(t.fid_wallet ?? 0) > 1 ? "s" : ""}).
          </p>
        ) : (
          <p className="mt-2 text-sm text-argent">
            Pas encore activé : la carte fonctionne en page web (à ajouter à l&apos;écran d&apos;accueil). Pour l&apos;activer, suivez le guide FIDELITE.md puis
            ajoutez les variables GOOGLE_WALLET_ISSUER_ID et GOOGLE_WALLET_SERVICE_ACCOUNT dans Netlify.
          </p>
        )}
        <p className="mt-2 text-sm text-gris">Sur iPhone, la carte s&apos;installe sur l&apos;écran d&apos;accueil et s&apos;ouvre comme une application.</p>
      </section>
    </div>
  );
}
