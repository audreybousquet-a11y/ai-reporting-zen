/**
 * CookieBanner.tsx — Bandeau cookies RGPD (site vitrine ar-ia.fr)
 */
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const COOKIE_KEY = "aria_cookie_consent";

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem(COOKIE_KEY);
    if (!consent) setVisible(true);
  }, []);

  const handleChoice = (accepted: boolean) => {
    localStorage.setItem(COOKIE_KEY, accepted ? "accepted" : "refused");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-0 left-0 right-0 z-[9999] bg-white border-t border-border shadow-[0_-4px_24px_rgba(0,0,0,0.08)] px-4 py-4 md:px-8">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-sm text-muted-foreground leading-relaxed text-center sm:text-left">
          ar.ia utilise des cookies strictement nécessaires au fonctionnement du service.
          Aucun cookie publicitaire n'est utilisé.{" "}
          <Link to="/politique-confidentialite" className="text-primary hover:underline">
            Politique de confidentialité
          </Link>
        </p>
        <div className="flex gap-3 shrink-0">
          <button
            onClick={() => handleChoice(false)}
            className="px-5 py-2 rounded-lg border border-border text-sm font-medium text-muted-foreground hover:border-primary hover:text-primary transition-colors"
          >
            Refuser
          </button>
          <button
            onClick={() => handleChoice(true)}
            className="px-5 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            Accepter
          </button>
        </div>
      </div>
    </div>
  );
}
