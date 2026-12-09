/** Manifeste propre à chaque carte : l'icône de l'écran d'accueil ouvre directement la carte de la cliente. */
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const safe = /^[A-Za-z0-9_-]{16,40}$/.test(token) ? token : "";
  const start = safe ? `/carte/${safe}` : "/fidelite";
  return new Response(
    JSON.stringify({
      name: "ALIA coiffure : carte fidélité",
      short_name: "ALIA fidélité",
      id: start,
      start_url: start,
      scope: start,
      display: "standalone",
      background_color: "#0D0D0D",
      theme_color: "#0D0D0D",
      lang: "fr",
      icons: [
        { src: "/wallet/logo.png", sizes: "660x660", type: "image/png", purpose: "any" },
        { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      ],
    }),
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "public, max-age=3600" } },
  );
}
