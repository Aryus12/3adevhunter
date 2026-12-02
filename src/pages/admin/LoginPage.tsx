import React, { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Globe2,
  KeyRound,
  Lock,
  Mail,
  MessageCircle,
  Search,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useThemeLang } from '../../contexts/ThemeLangContext';

export function LoginPage() {
  const {
    user,
    loading,
    isAdmin,
    adminChecked,
    loginWithGoogle,
    loginWithEmail,
    registerWithEmail,
    resendVerification,
    sendResetPassword,
    logout,
  } = useAuth();
  const { t } = useThemeLang();
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && adminChecked && user && isAdmin) {
    return <Navigate to="/hunter" replace />;
  }

  const handleGoogle = async () => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur de connexion Google.';
      if (msg.includes('popup-blocked')) {
        setError('La fenêtre Google a été bloquée par votre navigateur. Autorisez les pop-ups pour ce site puis réessayez.');
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setBusy(true);
    try {
      if (mode === 'reset') {
        await sendResetPassword(email.trim());
        setInfo('E-mail de réinitialisation envoyé si le compte existe.');
      } else if (mode === 'register') {
        await registerWithEmail(email.trim(), password);
        setInfo('Compte créé. Vérifiez votre boîte e-mail et cliquez sur le lien de confirmation avant de vous connecter.');
      } else {
        await loginWithEmail(email.trim(), password);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur d’authentification';
      if (msg.includes('operation-not-allowed')) {
        setError(
          'La connexion par mot de passe n’est pas encore activée dans Firebase Console > Authentication > Sign-in method. Cliquez sur « Continuer avec Google » ci-dessus pour accéder immédiatement.'
        );
      } else if (msg.includes('invalid-credential') || msg.includes('user-not-found')) {
        setError('Identifiants incorrects ou compte inexistant. Utilisez « Continuer avec Google » ou créez le compte e-mail.');
      } else {
        setError(msg);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#101114] text-[#F5F5F5] flex flex-col justify-between p-6">
      <header className="max-w-[1200px] w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <span className="w-7 h-7 rounded bg-[#D92332] text-white font-display font-bold text-xs flex items-center justify-center">
            3A
          </span>
          <span className="font-display font-bold text-base tracking-tight">3ADev Client Hunter</span>
        </div>
        <Link
          to="/public"
          className="px-3.5 py-2 bg-[#191B20] hover:bg-[#202228] border border-[#30323A] rounded-md text-xs text-[#F5F5F5] transition-colors inline-flex items-center gap-1.5"
        >
          <span>{t('Portail Client Public (Inbound)', 'Public Inbound Portal')}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </header>

      <main className="max-w-[1100px] w-full mx-auto my-auto py-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="text-xs font-mono text-[#D92332]">
            3ADev Innovation · Moteur de prospection B2B &amp; Acquisition
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.15]">
            {t(
              'Trouvez des clients et des opportunités réelles partout dans le monde.',
              'Find real B2B clients and buying opportunities worldwide.'
            )}
          </h1>
          <p className="text-sm sm:text-base text-[#9297A1] max-w-xl leading-relaxed">
            {t(
              '3ADev Client Hunter recherche des entreprises qui ont besoin de vos services, détecte les appels d’offres et intentions d’achat actives, analyse leur site web, calcule un score commercial sur 100 et prépare vos messages WhatsApp et e-mails.',
              'Discover businesses that need your digital solutions, detect active buying intent and RFPs, audit their web presence, score every lead out of 100, and launch WhatsApp and email outreach.'
            )}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs">
            <div className="bg-[#191B20] border border-[#30323A] rounded-lg p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-[#F5F5F5]">
                <Search className="w-4 h-4 text-[#D92332]" />
                <span>Hunter Engine Multi-Sources</span>
              </div>
              <p className="text-[#9297A1]">
                Recherche mondiale par pays, secteur ou langage naturel (Google Search Grounding, Places, Brave, Tavily, RFP).
              </p>
            </div>
            <div className="bg-[#191B20] border border-[#30323A] rounded-lg p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-[#F5F5F5]">
                <Sparkles className="w-4 h-4 text-[#D92332]" />
                <span>Qualification &amp; Scoring IA</span>
              </div>
              <p className="text-[#9297A1]">
                Audit technique non intrusif, identification du besoin exact et score commercial pondéré sur 100.
              </p>
            </div>
            <div className="bg-[#191B20] border border-[#30323A] rounded-lg p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-[#F5F5F5]">
                <MessageCircle className="w-4 h-4 text-[#D92332]" />
                <span>Prospection WhatsApp &amp; E-mail</span>
              </div>
              <p className="text-[#9297A1]">
                Génération de messages personnalisés, ouverture directe wa.me (+229 0140068605) et envoi Resend.
              </p>
            </div>
            <div className="bg-[#191B20] border border-[#30323A] rounded-lg p-4 space-y-1.5">
              <div className="flex items-center gap-2 font-semibold text-[#F5F5F5]">
                <Globe2 className="w-4 h-4 text-[#D92332]" />
                <span>CRM Pipeline + Portail Inbound</span>
              </div>
              <p className="text-[#9297A1]">
                Kanban 12 statuts, relances, Assistant IA et réception sécurisée des demandes clients entrantes.
              </p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#191B20] border border-[#30323A] rounded-lg p-7 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold tracking-tight">
              {t('Accéder à votre espace Hunter', 'Access Your Hunter Workspace')}
            </h2>
            <p className="text-xs text-[#9297A1]">
              {t(
                'Connectez-vous en un clic avec Google (tbayi192@gmail.com ou aryusayi2@gmail.com) pour ouvrir le moteur de recherche de clients.',
                'Sign in with one click using Google to open the client-hunting engine.'
              )}
            </p>
          </div>

          {user && adminChecked && !isAdmin && (
            <div className="p-4 rounded-md bg-amber-500/10 border border-amber-500/30 text-xs text-amber-300 space-y-2">
              <div className="flex items-center gap-2 font-medium">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{user.emailVerified ? 'Accès administrateur requis' : 'Vérification e-mail requise'}</span>
              </div>
              {!user.emailVerified ? (
                <p>
                  Votre adresse <span className="font-mono">{user.email}</span> n’est pas encore vérifiée. Cliquez sur le
                  lien reçu par e-mail ou utilisez Google Sign-In.
                </p>
              ) : (
                <p>
                  Le compte <span className="font-mono">{user.email}</span> n’est pas autorisé dans la liste des
                  administrateurs de 3ADev Innovation.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {!user.emailVerified && (
                  <button
                    onClick={() => resendVerification().then(() => setInfo('E-mail de vérification renvoyé.'))}
                    className="px-3 py-1.5 bg-[#D92332] rounded text-white"
                  >
                    Renvoyer le lien
                  </button>
                )}
                <button
                  onClick={() => logout()}
                  className="px-3 py-1.5 bg-[#202228] border border-[#30323A] rounded text-[#F5F5F5] hover:bg-[#30323A]"
                >
                  Changer de compte
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-md bg-[#D92332]/10 border border-[#D92332]/40 text-xs text-red-300">
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300">
              {info}
            </div>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={handleGoogle}
            className="w-full py-3.5 px-4 bg-[#D92332] hover:bg-[#B91F2C] disabled:opacity-50 text-white text-sm font-semibold rounded-md transition-colors flex items-center justify-center gap-2"
          >
            <KeyRound className="w-4 h-4" />
            <span>{t('Continuer avec Google (Accès immédiat)', 'Continue with Google (Instant Access)')}</span>
          </button>

          <div className="border-t border-[#30323A] pt-3">
            <button
              type="button"
              onClick={() => setShowEmailForm((v) => !v)}
              className="w-full flex items-center justify-between text-xs text-[#9297A1] hover:text-[#F5F5F5]"
            >
              <span>Connexion par e-mail &amp; mot de passe (optionnel)</span>
              {showEmailForm ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </button>

            {showEmailForm && (
              <form onSubmit={handleEmailSubmit} className="space-y-3.5 pt-4">
                <div className="flex gap-2 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className={`px-2.5 py-1 rounded ${
                      mode === 'login' ? 'bg-[#D92332] text-white' : 'bg-[#101114] text-[#9297A1]'
                    }`}
                  >
                    Connexion
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('register')}
                    className={`px-2.5 py-1 rounded ${
                      mode === 'register' ? 'bg-[#D92332] text-white' : 'bg-[#101114] text-[#9297A1]'
                    }`}
                  >
                    Créer compte
                  </button>
                  <button
                    type="button"
                    onClick={() => setMode('reset')}
                    className={`px-2.5 py-1 rounded ${
                      mode === 'reset' ? 'bg-[#D92332] text-white' : 'bg-[#101114] text-[#9297A1]'
                    }`}
                  >
                    Mot de passe oublié
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-medium text-[#9297A1]">E-mail professionnel</label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-[#9297A1] absolute left-3 top-2.5" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="aryusayi2@gmail.com"
                      className="w-full pl-9 pr-3 py-2 bg-[#101114] border border-[#30323A] focus:border-[#D92332] outline-none rounded-md text-sm text-[#F5F5F5]"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div className="space-y-1">
                    <label className="block text-xs font-medium text-[#9297A1]">Mot de passe</label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#9297A1] absolute left-3 top-2.5" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-9 pr-3 py-2 bg-[#101114] border border-[#30323A] focus:border-[#D92332] outline-none rounded-md text-sm text-[#F5F5F5]"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 bg-[#202228] hover:bg-[#30323A] border border-[#30323A] text-[#F5F5F5] text-xs font-medium rounded-md transition-colors disabled:opacity-50"
                >
                  {mode === 'login'
                    ? t('Se connecter par e-mail', 'Sign in with email')
                    : mode === 'register'
                    ? t('Créer le compte par e-mail', 'Create email account')
                    : t('Envoyer le lien de réinitialisation', 'Send reset email')}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="text-center text-xs text-[#9297A1]">
        Find opportunities. Connect businesses. Build solutions.
      </footer>
    </div>
  );
}
