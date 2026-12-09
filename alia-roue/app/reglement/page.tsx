import Link from "next/link";
import type { Metadata } from "next";
import { SALON } from "@/lib/config";
import { CARD_TTL_DAYS, getLoyalty } from "@/lib/fidelite";
import { getConfig } from "@/lib/game";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Règlement et données | ALIA coiffure" };

export default async function Reglement() {
  const [c, f] = await Promise.all([getConfig(), getLoyalty()]);
  const sections: [string, string[], string?][] = [
    [
      "Le jeu",
      [
        `Jeu gratuit et sans obligation d'achat, proposé par ${SALON.name}, ${SALON.address}.`,
        "Chaque case de la roue est un cadeau : toutes les participations sont gagnantes.",
        `Une participation par personne et par numéro de téléphone${c.replayDays > 0 ? `, tous les ${c.replayDays} jours` : ""}.`,
        "L'invitation à laisser un avis Google est facultative et n'a aucun lien avec le cadeau : la roue tourne dans tous les cas.",
      ],
    ],
    [
      "Le cadeau",
      [
        `Le cadeau s'utilise au salon${c.delayDays > 0 ? ` à partir de ${c.delayDays === 1 ? "la visite suivante (dès le lendemain)" : `${c.delayDays} jours après la partie`}` : ""}, pendant ${c.validityDays} jours, sur présentation du code.`,
        "Il n'est ni échangeable, ni remboursable, ni cumulable avec une autre offre, sauf accord du salon. Un code ne sert qu'une fois.",
      ],
    ],
    [
      "Vos données",
      [
        `${SALON.name} enregistre votre prénom et votre numéro de téléphone pour retrouver votre cadeau et limiter le jeu à une participation par personne. Base légale : votre consentement.`,
        "Ces données ne sont ni revendues, ni utilisées pour de la publicité. Elles sont supprimées automatiquement un an après la fin de validité du cadeau.",
        `Pour les consulter, les corriger ou les supprimer, contactez le salon au ${SALON.phone}. Vous pouvez aussi saisir la CNIL (cnil.fr).`,
      ],
    ],
    [
      "La carte de fidélité",
      [
        `Carte gratuite et sans obligation d'achat, proposée par ${SALON.name}. Une carte par personne et par numéro de téléphone.`,
        `Un tampon est ajouté par le salon à chaque visite avec prestation. Au bout de ${f.stampsRequired} tampons, la cliente reçoit la récompense : ${f.rewardName}. La carte repart alors de zéro.`,
        "La récompense n'est ni échangeable, ni remboursable. Le salon peut modifier la récompense ou le nombre de tampons ; les tampons déjà obtenus restent acquis.",
        "La carte n'a aucun lien avec les avis Google : aucun tampon ni récompense n'est donné en échange d'un avis.",
        `${SALON.name} enregistre votre prénom, votre numéro de téléphone et l'historique de vos tampons pour tenir votre carte. Base légale : votre consentement. Ces données ne sont ni revendues, ni utilisées pour de la publicité.`,
        `Elles sont supprimées automatiquement après ${Math.round(CARD_TTL_DAYS / 365)} ans sans visite, ou plus tôt sur simple demande au ${SALON.phone}. Si vous ajoutez la carte à Google Wallet, Google la conserve dans votre compte selon ses propres règles ; vous pouvez la retirer à tout moment depuis l'application.`,
      ],
      "fidelite",
    ],
  ];
  return (
    <main className="mx-auto max-w-2xl px-5 pt-10 pb-24">
      <Link href="/" className="inline-flex min-h-11 items-center text-sm text-argent underline underline-offset-4">
        Retour au jeu
      </Link>
      <div className="mt-4">
        <Logo />
      </div>
      <h1 className="mt-8 font-display text-4xl">Règlement et données</h1>
      {sections.map(([h, ps, id]) => (
        <section key={h} id={id} className="mt-8 scroll-mt-6">
          <h2 className="text-lg font-semibold text-rose">{h}</h2>
          {ps.map((p) => (
            <p key={p} className="mt-2 text-argent">
              {p}
            </p>
          ))}
        </section>
      ))}
    </main>
  );
}
