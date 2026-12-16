import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { CreditCard, Mail, Loader2, ArrowLeft, PartyPopper, Lock, Construction, Phone } from "lucide-react";
import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, CardNumberElement, CardExpiryElement, CardCvcElement, useStripe, useElements } from "@stripe/react-stripe-js";

const API_URL = import.meta.env.DEV ? "https://dev.ar-ia.fr" : "https://dev.ar-ia.fr";
let stripePromise: ReturnType<typeof loadStripe> | null = null;

async function getStripe() {
  if (!stripePromise) {
    const res = await fetch(`${API_URL}/api/stripe-config`);
    const { publishableKey } = await res.json();
    stripePromise = loadStripe(publishableKey);
  }
  return stripePromise;
}

/* ── Gate mot de passe (même que Tarifs) ────────────────────────────────── */

const GATE_PASSWORD = "aria2024";

function PasswordGate({ children }: { children: React.ReactNode }) {
  const [unlocked, setUnlocked] = useState(false);
  const [input, setInput] = useState("");
  const [error, setError] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (input === GATE_PASSWORD) {
      setUnlocked(true);
    } else {
      setError(true);
      setTimeout(() => setError(false), 2000);
    }
  };

  if (unlocked) return <>{children}</>;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <section className="pt-36 pb-20">
        <div className="container mx-auto px-4 max-w-md text-center">
          <div className="h-20 w-20 rounded-2xl hero-gradient flex items-center justify-center mx-auto mb-8">
            <Construction className="h-10 w-10 text-white" />
          </div>
          <h1 className="text-3xl font-extrabold text-foreground mb-3">Page en construction</h1>
          <p className="text-muted-foreground mb-8 leading-relaxed">
            Nous travaillons sur notre grille tarifaire.<br />
            Contactez-nous pour un devis personnalisé.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-10">
            <Button variant="default" size="lg" asChild>
              <a href="mailto:audreybousquet@abcarre.fr" className="flex items-center gap-2">
                <Mail className="h-4 w-4" /> Demander un devis
              </a>
            </Button>
            <Button variant="outline" size="lg" asChild>
              <a href="tel:+33633490647" className="flex items-center gap-2">
                <Phone className="h-4 w-4" /> 06 33 49 06 47
              </a>
            </Button>
          </div>

          <div className="border-t pt-8">
            <form onSubmit={handleSubmit} className="max-w-xs mx-auto">
              <label className="flex items-center gap-2 text-sm text-muted-foreground mb-3 justify-center">
                <Lock className="h-3.5 w-3.5" /> Accès réservé
              </label>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  placeholder="Mot de passe"
                  className={`flex-1 rounded-lg border px-3 py-2.5 text-sm outline-none transition-colors ${
                    error ? "border-red-400 bg-red-50" : "border-input focus:border-primary focus:ring-2 focus:ring-primary/30"
                  }`}
                />
                <Button type="submit" size="default">OK</Button>
              </div>
              {error && <p className="text-red-500 text-xs mt-2">Mot de passe incorrect</p>}
            </form>
          </div>
        </div>
      </section>
      <Footer />
    </div>
  );
}

type FormulaId = "min" | "mid" | "max";

const PRIX: Record<FormulaId, number> = { min: 29, mid: 34, max: 39 };

function prixUnitaire(nb: number, formule: FormulaId) {
  return PRIX[formule];
}

const SOURCES_OPTIONS = [
  { id: "deytime", nom: "DeyTime", prix: 5 },
  { id: "extrabat", nom: "Extrabat", prix: 10 },
  { id: "pennylane", nom: "Pennylane", prix: 10 },
  { id: "meteo", nom: "Open Météo", prix: 2 },
];

/* ── Composant formulaire Stripe Elements ─────────────────────────────── */

function CheckoutForm({ totalMois, nbUsersTotal, lignes, onSuccess, onError, clientSecret }: {
  totalMois: number;
  nbUsersTotal: number;
  lignes: LicenceLine[];
  onSuccess: (data: any) => void;
  onError: (msg: string) => void;
  clientSecret: string;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setLoading(true);
    onError("");

    const cardNumber = elements.getElement(CardNumberElement);
    if (!cardNumber) { onError("Erreur interne"); setLoading(false); return; }

    // Detecter si c'est un SetupIntent (promo 100%) ou PaymentIntent (paiement normal)
    const isSetup = clientSecret.startsWith("seti_");

    if (isSetup) {
      const result = await stripe.confirmCardSetup(clientSecret, {
        payment_method: { card: cardNumber },
      });
      if (result.error) {
        onError(result.error.message || "Erreur de paiement");
        setLoading(false);
      } else if (result.setupIntent?.status === "succeeded") {
        onSuccess({ setupIntentId: result.setupIntent.id });
      } else {
        onError("Le paiement n'a pas abouti. Veuillez réessayer.");
        setLoading(false);
      }
    } else {
      const result = await stripe.confirmCardPayment(clientSecret, {
        payment_method: { card: cardNumber },
      });
      if (result.error) {
        onError(result.error.message || "Erreur de paiement");
        setLoading(false);
      } else if (result.paymentIntent?.status === "succeeded") {
        onSuccess({ paymentIntentId: result.paymentIntent.id });
      } else {
        onError("Le paiement n'a pas abouti. Veuillez réessayer.");
        setLoading(false);
      }
    }
  };

  const fieldStyle = { base: { fontSize: "16px", color: "#1a1a1a", "::placeholder": { color: "#a0a0a0" } } };

  return (
    <form onSubmit={handleSubmit}>
      <div className="space-y-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">Numéro de carte</label>
          <div className="rounded-lg border border-input px-3 py-3">
            <CardNumberElement options={{ style: fieldStyle }} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Date d'expiration</label>
            <div className="rounded-lg border border-input px-3 py-3">
              <CardExpiryElement options={{ style: fieldStyle }} />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">CVC</label>
            <div className="rounded-lg border border-input px-3 py-3">
              <CardCvcElement options={{ style: fieldStyle }} />
            </div>
          </div>
        </div>
      </div>
      <Button size="lg" className="w-full" type="submit" disabled={!stripe || loading}>
        {loading ? (
          <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Paiement en cours...</>
        ) : (
          <><CreditCard className="h-4 w-4 mr-2" /> Payer {totalMois} EUR HT / mois</>
        )}
      </Button>
    </form>
  );
}

type Step = "form" | "payment" | "processing" | "success";

type LicenceLine = { formule: FormulaId; nb: number };

const Souscrire = () => {
  // Récupérer les paramètres du simulateur
  const qs = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
  const parsedLignes: LicenceLine[] = (() => {
    try {
      const raw = qs?.get("l") || "";
      if (!raw) return [{ formule: "mid" as FormulaId, nb: 1 }];
      return raw.split(",").map(p => {
        const parts = p.split(":");
        return { formule: (parts[0] || "mid") as FormulaId, nb: parseInt(parts[1]) || 1 };
      });
    } catch { return [{ formule: "mid" as FormulaId, nb: 1 }]; }
  })();
  const parsedOptions = (qs?.get("options") || "").split(",").filter(Boolean);
  const parsedFormation = qs?.get("formation") !== "0";

  const [step, setStep] = useState<Step>("form");
  useEffect(() => { window.scrollTo(0, 0); }, [step]);

  const [lignes, setLignes] = useState<LicenceLine[]>(parsedLignes);
  const [options, setOptions] = useState<string[]>(parsedOptions);
  const [formation, setFormation] = useState(parsedFormation);
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [entreprise, setEntreprise] = useState("");
  const [telephone, setTelephone] = useState("");
  const [result, setResult] = useState<any>(null);
  const [error, setError] = useState("");
  const [clientSecret, setClientSecret] = useState("");
  const [stripeInstance, setStripeInstance] = useState<any>(null);
  const [acceptCgv, setAcceptCgv] = useState(false);
  const [promoCode] = useState(qs?.get("promo") || "");
  const [promoValid, setPromoValid] = useState<null | {promo_id: string; description: string; percent_off: number; duration: string; duration_in_months: number | null}>(null);
  const [promoLoading, setPromoLoading] = useState(false);

  // Auto-valider le code promo s'il vient de l'URL
  useEffect(() => {
    const urlPromo = qs?.get("promo");
    if (urlPromo) {
      setPromoLoading(true);
      fetch(`${API_URL}/api/promo/validate/${encodeURIComponent(urlPromo)}`)
        .then(r => r.json())
        .then(data => { if (data.valid) setPromoValid(data); })
        .catch(() => {})
        .finally(() => setPromoLoading(false));
    }
  }, []);

  const nbUsersTotal = lignes.reduce((sum, l) => sum + l.nb, 0);
  // Connecteurs = prix fixe par entreprise
  const sourcesExtra = SOURCES_OPTIONS.filter(s => options.includes(s.id)).reduce((sum, s) => sum + s.prix, 0);
  const FORMATION_PRIX = 350;
  const totalLicences = lignes.reduce((sum, l) => sum + prixUnitaire(l.nb, l.formule) * l.nb, 0);
  const totalMois = totalLicences + sourcesExtra;
  const premierMois = totalMois + (formation ? FORMATION_PRIX : 0);

  const toggleOption = (id: string) => {
    setOptions(prev => prev.includes(id) ? prev.filter(o => o !== id) : [...prev, id]);
  };

  const handleGoToPayment = async () => {
    setError("");
    setStep("processing");
    try {
      // Créer l'abonnement Stripe côté serveur
      const resp = await fetch(`${API_URL}/api/create-subscription`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prenom, nom, email, entreprise, telephone, lignes, options, formation, promo_code: promoValid ? promoCode : "" }),
      });
      const data = await resp.json();
      if (data.clientSecret) {
        setClientSecret(data.clientSecret);
        const s = await getStripe();
        setStripeInstance(s);
        setStep("payment");
      } else {
        setError(data.error || "Erreur lors de la création du paiement");
        setStep("form");
      }
    } catch (e) {
      setError("Erreur de connexion. Veuillez réessayer.");
      setStep("form");
    }
  };

  const handlePaymentSuccess = async (data: any) => {
    setStep("processing");
    try {
      // Le webhook Stripe crée le compte automatiquement.
      // On attend un peu puis on affiche le succès.
      // En mode test, on appelle /api/subscribe directement comme fallback.
      const resp = await fetch(`${API_URL}/api/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prenom, nom, email, entreprise, telephone, lignes,
          nb_users: nbUsersTotal,
          formule: lignes[0]?.formule || "mid",
          options,
          formation,
          stripe_payment_intent: data.paymentIntentId || data.setupIntentId,
        }),
      });
      const result = await resp.json();
      if (result.success) {
        setResult(result);
        setStep("success");
      } else if (resp.status === 409) {
        // Compte déjà créé par le webhook
        setResult({ email, password: "(envoyé par email)" });
        setStep("success");
      } else {
        setError(result.error || "Erreur lors de la création du compte");
        setStep("form");
      }
    } catch (e) {
      setError("Paiement validé mais erreur de création de compte. Contactez-nous.");
      setStep("form");
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />

      <section className="pt-28 pb-16 md:pt-36 md:pb-20">
        <div className="container mx-auto px-4 max-w-2xl">

          {/* ── Étape 1 : Formulaire ──────────────────────────────── */}
          {step === "form" && (
            <div>
              <Link to="/tarifs" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary mb-6">
                <ArrowLeft className="h-4 w-4" /> Retour aux tarifs
              </Link>
              <h1 className="text-3xl font-extrabold text-foreground mb-2">Souscrire à ar.ia</h1>
              <p className="text-muted-foreground mb-8">Créez votre compte en quelques minutes.</p>

              <div className="space-y-6">
                {/* Récap commande en haut */}
                <div className="bg-card border rounded-2xl p-5">
                  {lignes.map((l, i) => {
                    const lpu = prixUnitaire(l.nb, l.formule);
                    return (
                      <div key={i} className="flex justify-between text-sm mb-1">
                        <span className="text-muted-foreground">{l.nb} utilisateur{l.nb > 1 ? "s" : ""} {l.formule.toUpperCase()} x {lpu} EUR HT</span>
                        <span className="font-semibold">{lpu * l.nb} EUR HT</span>
                      </div>
                    );
                  })}
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-muted-foreground">Excel / Google Sheets</span>
                    <span className="font-semibold text-green-600">Inclus</span>
                  </div>
                  {SOURCES_OPTIONS.filter(s => options.includes(s.id)).map(s => (
                    <div key={s.id} className="flex justify-between text-sm mb-1">
                      <span className="text-muted-foreground">{s.nom}</span>
                      <span className="font-semibold text-primary">+ {s.prix} EUR HT</span>
                    </div>
                  ))}
                  {formation && (
                    <>
                      <hr className="my-3 border-border" />
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-muted-foreground">Formation prise en main (1 demi-journée)</span>
                        <span className="font-semibold text-primary">{FORMATION_PRIX} EUR HT</span>
                      </div>
                      <p className="text-xs text-muted-foreground/70 italic">Facturée une seule fois, à la 1ère mensualité.</p>
                    </>
                  )}
                  {promoValid && (
                    <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-green-600 font-semibold">{promoValid.description}</span>
                        <span className="text-green-600 font-bold">{promoValid.percent_off === 100 ? "Offert" : `-${promoValid.percent_off}%`}</span>
                      </div>
                      <p className="text-green-700 text-xs mt-1">
                        {promoValid.percent_off === 100 && promoValid.duration_in_months
                          ? `${promoValid.duration_in_months} premier${promoValid.duration_in_months > 1 ? "s" : ""} mois gratuit${promoValid.duration_in_months > 1 ? "s" : ""} puis ${totalMois} € HT/mois`
                          : promoValid.duration_in_months
                            ? `-${promoValid.percent_off}% pendant ${promoValid.duration_in_months} mois puis ${totalMois} € HT/mois`
                            : `-${promoValid.percent_off}% permanent`
                        }
                      </p>
                    </div>
                  )}
                  {promoLoading && (
                    <p className="text-sm text-muted-foreground">Validation du code promo...</p>
                  )}
                  <hr className="my-3 border-border" />
                  {promoValid && promoValid.percent_off === 100 ? (
                    <div className="flex justify-between">
                      <span className="font-semibold text-foreground">Total mensuel</span>
                      <span className="text-2xl font-extrabold text-green-600">0 € HT <span className="text-sm font-normal text-muted-foreground">puis {totalMois} € HT/mois</span></span>
                    </div>
                  ) : promoValid ? (
                    <div className="flex justify-between">
                      <span className="font-semibold text-foreground">Total mensuel</span>
                      <span className="text-2xl font-extrabold text-primary"><span className="line-through text-muted-foreground text-lg mr-2">{totalMois} €</span>{Math.round(totalMois * (1 - promoValid.percent_off / 100))} € HT</span>
                    </div>
                  ) : formation ? (
                    <>
                      <div className="flex justify-between mb-1">
                        <span className="font-semibold text-foreground">1ère facturation</span>
                        <span className="text-2xl font-extrabold text-primary">{premierMois} EUR HT</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Puis chaque mois</span>
                        <span className="font-semibold text-foreground">{totalMois} EUR HT</span>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between">
                      <span className="font-semibold text-foreground">Total mensuel</span>
                      <span className="text-2xl font-extrabold text-primary">{totalMois} EUR HT</span>
                    </div>
                  )}
                </div>

                {/* Informations personnelles */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">Prénom *</label>
                    <input value={prenom} onChange={e => setPrenom(e.target.value)}
                      className="w-full rounded-lg border border-input px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none" />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">Nom *</label>
                    <input value={nom} onChange={e => setNom(e.target.value)}
                      className="w-full rounded-lg border border-input px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none" />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Email professionnel *</label>
                  <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                    className="w-full rounded-lg border border-input px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Entreprise *</label>
                  <input value={entreprise} onChange={e => setEntreprise(e.target.value)}
                    className="w-full rounded-lg border border-input px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Téléphone</label>
                  <input value={telephone} onChange={e => setTelephone(e.target.value)}
                    className="w-full rounded-lg border border-input px-3 py-2.5 text-sm focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none" />
                </div>

                {/* Acceptation CGV */}
                <label className="flex items-start gap-3 cursor-pointer">
                  <input type="checkbox" checked={acceptCgv} onChange={e => setAcceptCgv(e.target.checked)} className="accent-primary h-4 w-4 mt-0.5" />
                  <span className="text-sm text-muted-foreground">
                    J'accepte les <a href="/mentions-legales" target="_blank" className="text-primary underline hover:text-primary/80">Conditions Générales de Vente</a> et la <a href="/politique-confidentialite" target="_blank" className="text-primary underline hover:text-primary/80">Politique de Confidentialité</a>
                  </span>
                </label>

                <Button size="lg" className="w-full" disabled={!prenom || !nom || !email || !entreprise || !acceptCgv}
                  onClick={handleGoToPayment}>
                  {formation
                    ? `Continuer — ${premierMois} EUR HT (1ère fois)`
                    : "Continuer vers le paiement"
                  }
                </Button>
              </div>
            </div>
          )}

          {/* ── Étape 2 : Paiement Stripe Elements ────────────────── */}
          {step === "payment" && clientSecret && stripeInstance && (
            <div>
              <button onClick={() => setStep("form")} className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary mb-6">
                <ArrowLeft className="h-4 w-4" /> Modifier mes informations
              </button>
              <h1 className="text-3xl font-extrabold text-foreground mb-2">Paiement</h1>
              <p className="text-muted-foreground mb-8">
                {promoValid && promoValid.percent_off === 100
                  ? `${promoValid.description} — 0 € HT puis ${totalMois} € HT / mois`
                  : promoValid
                    ? `${Math.round(totalMois * (1 - promoValid.percent_off / 100))} € HT / mois (${promoValid.description})`
                    : formation
                      ? `${premierMois} EUR HT (1ère facturation) puis ${totalMois} EUR HT / mois`
                      : `${totalMois} EUR HT / mois`
                }
                {" — "}{nbUsersTotal} utilisateur{nbUsersTotal > 1 ? "s" : ""} ({lignes.map(l => `${l.nb} ${l.formule.toUpperCase()}`).join(" + ")})
              </p>

              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-4 mb-6 text-sm">{error}</div>
              )}

              <div className="bg-card border rounded-2xl p-6">
                <div className="flex items-center gap-3 mb-6">
                  <CreditCard className="h-6 w-6 text-primary" />
                  <h3 className="font-semibold text-foreground">Informations de paiement</h3>
                </div>

                <Elements stripe={stripeInstance} options={{
                  clientSecret,
                  appearance: { theme: "stripe", variables: { colorPrimary: "#3AA48A" } },
                }}>
                  <CheckoutForm
                    totalMois={totalMois}
                    nbUsersTotal={nbUsersTotal}
                    lignes={lignes}
                    onSuccess={handlePaymentSuccess}
                    onError={setError}
                    clientSecret={clientSecret}
                  />
                </Elements>
              </div>

              <p className="text-xs text-muted-foreground text-center mt-4">
                Paiement sécurisé par Stripe · Sans engagement · Résiliable à tout moment
              </p>
            </div>
          )}

          {/* ── Étape 3 : Processing ──────────────────────────────── */}
          {step === "processing" && (
            <div className="text-center py-20">
              <Loader2 className="h-12 w-12 text-primary animate-spin mx-auto mb-6" />
              <h2 className="text-xl font-bold text-foreground mb-2">Création de votre compte en cours...</h2>
              <p className="text-muted-foreground">Configuration de votre espace, envoi des emails...</p>
            </div>
          )}

          {/* ── Étape 4 : Succès ──────────────────────────────────── */}
          {step === "success" && result && (
            <div className="text-center">
              <div className="h-20 w-20 rounded-full hero-gradient flex items-center justify-center mx-auto mb-6">
                <PartyPopper className="h-10 w-10 text-white" />
              </div>
              <h1 className="text-3xl font-extrabold text-foreground mb-2">Bienvenue sur ar.ia !</h1>
              <p className="text-muted-foreground mb-8">Votre compte a été créé avec succès.</p>

              <div className="bg-card border rounded-2xl p-6 text-left max-w-md mx-auto mb-8">
                <h3 className="font-semibold text-foreground mb-4">Vos identifiants de connexion</h3>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Adresse</span>
                    <a href="https://app.ar-ia.fr/v2/app" className="text-sm font-semibold text-primary">app.ar-ia.fr/v2</a>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Identifiant</span>
                    <span className="text-sm font-semibold text-foreground">{result.email}</span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-sm text-muted-foreground">Mot de passe</span>
                    <span className="text-sm text-muted-foreground italic">envoyé par email</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <Button size="lg" asChild>
                  <a href="https://app.ar-ia.fr/v2/app">Se connecter à ar.ia</a>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link to="/tarifs">Retour aux tarifs</Link>
                </Button>
              </div>

              <p className="text-sm text-muted-foreground mt-6">
                <Mail className="h-4 w-4 inline mr-1" />
                Un email avec vos identifiants a été envoyé à <strong>{result.email}</strong>.
                <br />Si vous ne le recevez pas dans les prochaines minutes, pensez à vérifier vos courriers indésirables (spams).
              </p>

            </div>
          )}

        </div>
      </section>

      <Footer />
    </div>
  );
};

export default Souscrire;
