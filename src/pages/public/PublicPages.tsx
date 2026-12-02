import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Globe2, Mail, MessageCircle, ShieldCheck } from 'lucide-react';
import { useThemeLang } from '../../contexts/ThemeLangContext';
import { submitSuppressionRequest } from '../../lib/firestoreRepo';
import { BRAND, buildWaMeUrl, CONTINENTS, SECTORS } from '../../shared/constants';
import type { PlatformSettings, ServiceItem } from '../../shared/types';

export function PublicHomePage({ settings, services }: { settings: PlatformSettings; services: ServiceItem[] }) {
  const { lang, t } = useThemeLang();
  const activeServices = services.filter((s) => s.active);
  const waUrl = buildWaMeUrl(
    settings.whatsappE164 || BRAND.defaultWhatsappE164,
    lang === 'en'
      ? 'Hello 3ADev Innovation, I would like to discuss a digital project.'
      : 'Bonjour 3ADev Innovation, je souhaite échanger au sujet d’un projet numérique.'
  );

  return (
    <div>
      {/* Hero Split */}
      <section className="max-w-[1200px] mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
          <div className="text-xs font-mono text-[#D92332]">
            {settings.companyName} · {t('Ingénierie logicielle internationale', 'International Software Engineering')}
          </div>
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1] text-[#F5F5F5]">
            {t(BRAND.heroHeadlineFr, BRAND.heroHeadlineEn)}
          </h1>
          <p className="text-base text-[#9297A1] max-w-xl leading-relaxed">
            {t(
              'Sites web haute performance, plateformes e-commerce, applications mobiles, CRM sur mesure et automatisation métier. Nous concevons des systèmes fiables pour les entreprises en Afrique, en Europe et en Amérique du Nord.',
              'High-performance websites, e-commerce platforms, mobile apps, custom CRMs, and workflow automation built for growing organizations worldwide.'
            )}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Link
              to="/public/request-project"
              className="px-5 py-3 bg-[#D92332] hover:bg-[#B91F2C] text-white text-sm font-medium rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <span>{t('Décrire mon projet', 'Describe My Project')}</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-5 py-3 bg-[#191B20] hover:bg-[#202228] border border-[#30323A] text-[#F5F5F5] text-sm font-medium rounded-md transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
            >
              <MessageCircle className="w-4 h-4 text-[#D92332]" />
              <span>{t('Contacter sur WhatsApp', 'Contact on WhatsApp')}</span>
            </a>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-[#9297A1] pt-2">
            <span>{settings.contactEmail}</span>
            <span aria-hidden="true">·</span>
            <span>WhatsApp : {settings.whatsappDisplay}</span>
            <span aria-hidden="true">·</span>
            <span>{CONTINENTS.length} régions couvertes</span>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-72 lg:h-full min-h-[340px] rounded-lg overflow-hidden border border-[#30323A] bg-[#191B20]">
            <img
              src="/src/assets/images/hero_digital_architecture_1796251695476.jpg"
              alt="Studio d’ingénierie logicielle 3ADev Innovation"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#101114]/85 via-transparent to-transparent" />
            <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between text-xs text-[#F5F5F5]">
              <span>{settings.slogan}</span>
              <span className="font-mono text-[#9297A1]">{activeServices.length} expertises</span>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities Asymmetric Bento */}
      <section className="border-t border-[#30323A] bg-[#191B20]/50">
        <div className="max-w-[1200px] mx-auto px-6 py-16 space-y-10">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {t('Solutions numériques commercialisées', 'Core Engineering Capabilities')}
              </h2>
              <p className="text-sm text-[#9297A1] max-w-xl">
                {t(
                  'Chaque prestation est cadrée pour résoudre un problème opérationnel mesurable.',
                  'Every engagement is engineered to solve concrete operational bottlenecks.'
                )}
              </p>
            </div>
            <Link to="/public/services" className="text-xs font-medium text-[#D92332] hover:underline whitespace-nowrap">
              {t('Voir les 18 services →', 'View all services →')}
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-[#191B20] border border-[#30323A] rounded-lg overflow-hidden grid grid-cols-1 md:grid-cols-2">
              <div className="p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-[#D92332]">01. Plateformes Web &amp; SaaS</div>
                  <h3 className="font-display text-xl font-semibold">
                    Applications web, CRM sur mesure &amp; logiciels de gestion
                  </h3>
                  <p className="text-sm text-[#9297A1]">
                    Architecture TypeScript, bases de données temps réel, automatisation de processus et intégrations API
                    sécurisées.
                  </p>
                </div>
                <Link to="/public/request-project" className="text-xs font-medium text-[#F5F5F5] hover:text-[#D92332]">
                  Demander une architecture →
                </Link>
              </div>
              <div className="h-56 md:h-auto bg-[#202228]">
                <img
                  src="/src/assets/images/solution_enterprise_web_1796251696502.jpg"
                  alt="Architecture SaaS et CRM sur mesure"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>

            <div className="bg-[#191B20] border border-[#30323A] rounded-lg overflow-hidden flex flex-col">
              <div className="h-44 bg-[#202228]">
                <img
                  src="/src/assets/images/solution_mobile_commerce_1796251696462.jpg"
                  alt="Applications mobiles et plateformes e-commerce"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-6 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="text-xs font-mono text-[#D92332]">02. Mobile &amp; E-commerce</div>
                  <h3 className="font-display text-lg font-semibold">Applications iOS/Android &amp; Paiements</h3>
                  <p className="text-xs text-[#9297A1]">
                    Boutiques en ligne, systèmes de réservation et passerelles de paiement locales et internationales.
                  </p>
                </div>
                <Link to="/public/services" className="text-xs font-medium text-[#F5F5F5] hover:text-[#D92332] pt-2">
                  Explorer le catalogue →
                </Link>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {activeServices.slice(0, 6).map((srv, idx) => (
              <div key={srv.id} className="bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-2">
                <div className="text-xs font-mono text-[#9297A1]">
                  {String(idx + 1).padStart(2, '0')}. {srv.category || 'Service'}
                </div>
                <div className="font-display font-semibold text-sm">{srv.name}</div>
                <p className="text-xs text-[#9297A1]">{srv.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

export function PublicServicesPage({ services }: { services: ServiceItem[] }) {
  const active = services.filter((s) => s.active);
  return (
    <div className="max-w-[1200px] mx-auto px-6 py-16 space-y-10">
      <div className="space-y-3 max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">Services &amp; Expertises 3ADev</h1>
        <p className="text-sm text-[#9297A1]">
          Catalogue complet de nos prestations numériques configurées pour accompagner les entreprises à chaque étape
          de leur croissance.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {active.map((srv, idx) => (
          <div key={srv.id} className="bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-3 flex flex-col justify-between">
            <div className="space-y-2">
              <div className="text-xs font-mono text-[#D92332]">
                {String(idx + 1).padStart(2, '0')}. {srv.category}
              </div>
              <h2 className="font-display text-base font-semibold">{srv.name}</h2>
              <p className="text-xs text-[#9297A1] leading-relaxed">{srv.description}</p>
            </div>
            <Link
              to={`/public/request-project?service=${encodeURIComponent(srv.name)}`}
              className="text-xs font-medium text-[#F5F5F5] hover:text-[#D92332] pt-2"
            >
              Demander un devis →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PublicSolutionsPage() {
  return (
    <div className="max-w-[1200px] mx-auto px-6 py-16 space-y-10">
      <div className="space-y-3 max-w-2xl">
        <h1 className="font-display text-3xl font-bold tracking-tight">Solutions par secteur &amp; marché</h1>
        <p className="text-sm text-[#9297A1]">
          Des architectures adaptées aux réalités opérationnelles de chaque secteur dans le monde entier.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {SECTORS.slice(0, 8).map((sector) => (
          <div key={sector} className="bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-2">
            <h2 className="font-display text-lg font-semibold">{sector}</h2>
            <p className="text-xs text-[#9297A1]">
              Digitalisation des processus, portails clients, prise de rendez-vous, paiement en ligne et CRM sur mesure.
            </p>
            <Link to="/public/request-project" className="text-xs text-[#D92332] hover:underline inline-block pt-1">
              Décrire un besoin dans ce secteur →
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PublicProjectsPage() {
  const blueprints = [
    {
      title: 'Portail de prise de rendez-vous & dossier patient',
      sector: 'Santé & Cliniques',
      scope: 'Application web, système de réservation, notifications automatisées WhatsApp/E-mail.',
    },
    {
      title: 'Plateforme e-commerce multi-devises & Mobile Money',
      sector: 'Commerce & Distribution',
      scope: 'Catalogue temps réel, panier optimisé mobile, paiement carte & Mobile Money, gestion des stocks.',
    },
    {
      title: 'CRM immobilier & suivi automatisé des mandats',
      sector: 'Immobilier & Construction',
      scope: 'Pipeline commercial, portail annonces SEO, relances automatiques et tableaux de bord.',
    },
    {
      title: 'ERP léger de gestion logistique & facturation',
      sector: 'Transport & Agroalimentaire',
      scope: 'Logiciel de gestion sur mesure, API partenaires, reporting financier et export comptable.',
    },
  ];
  return (
    <div className="max-w-[1200px] mx-auto px-6 py-16 space-y-10">
      <div className="space-y-3 max-w-2xl">
        <h1 className="font-display text-3xl font-bold tracking-tight">Réalisations &amp; Architectures livrables</h1>
        <p className="text-sm text-[#9297A1]">
          Exemples concrets de systèmes numériques conçus et déployés par 3ADev Innovation.
        </p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {blueprints.map((b) => (
          <div key={b.title} className="bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-3">
            <div className="text-xs font-mono text-[#D92332]">{b.sector}</div>
            <h2 className="font-display text-lg font-semibold">{b.title}</h2>
            <p className="text-xs text-[#9297A1]">{b.scope}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function PublicAboutPage({ settings }: { settings: PlatformSettings }) {
  return (
    <div className="max-w-[1200px] mx-auto px-6 py-16 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
        <div className="space-y-4">
          <div className="text-xs font-mono text-[#D92332]">{settings.companyName}</div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            Partenaire technologique international des entreprises ambitieuses.
          </h1>
          <p className="text-sm text-[#9297A1] leading-relaxed">
            {settings.companyName} conçoit des logiciels, sites web, applications mobiles et systèmes d’automatisation
            sur mesure. Notre mission : transformer chaque défi numérique en levier de croissance mesurable.
          </p>
          <div className="flex items-center gap-2 text-xs text-[#9297A1]">
            <Globe2 className="w-4 h-4 text-[#D92332]" />
            <span>Intervention internationale : {CONTINENTS.join(', ')}</span>
          </div>
        </div>
        <div className="h-72 sm:h-80 rounded-lg overflow-hidden border border-[#30323A] bg-[#191B20]">
          <img
            src="/src/assets/images/about_3adev_studio_1796251696738.jpg"
            alt="Siège technologique 3ADev Innovation"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
          />
        </div>
      </div>
    </div>
  );
}

export function PublicContactPage({ settings }: { settings: PlatformSettings }) {
  const waUrl = buildWaMeUrl(
    settings.whatsappE164 || BRAND.defaultWhatsappE164,
    'Bonjour 3ADev Innovation, je souhaite vous contacter au sujet de nos besoins numériques.'
  );

  return (
    <div className="max-w-[900px] mx-auto px-6 py-16 space-y-8">
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-bold tracking-tight">Contacter 3ADev Innovation</h1>
        <p className="text-sm text-[#9297A1]">
          Échangez directement avec notre équipe commerciale par WhatsApp, par e-mail ou via notre formulaire projet.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2 font-display font-semibold">
            <MessageCircle className="w-5 h-5 text-[#D92332]" />
            <span>WhatsApp Direct</span>
          </div>
          <div className="font-mono text-lg">{settings.whatsappDisplay}</div>
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D92332] hover:bg-[#B91F2C] text-white text-xs font-medium rounded-md"
          >
            <span>Démarrer la conversation WhatsApp</span>
          </a>
        </div>

        <div className="bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-4">
          <div className="flex items-center gap-2 font-display font-semibold">
            <Mail className="w-5 h-5 text-[#D92332]" />
            <span>E-mail professionnel</span>
          </div>
          <div className="font-mono text-base break-all">{settings.contactEmail}</div>
          <Link
            to="/public/request-project"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#202228] hover:bg-[#30323A] border border-[#30323A] text-white text-xs font-medium rounded-md"
          >
            <span>Décrire mon projet en ligne</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function PublicPrivacyPage({ settings }: { settings: PlatformSettings }) {
  const [email, setEmail] = useState('');
  const [requestType, setRequestType] = useState<'unsubscribe' | 'delete_data'>('unsubscribe');
  const [reason, setReason] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSuppression = async (e: React.FormEvent) => {
    e.preventDefault();
    await submitSuppressionRequest({ email: email.trim(), requestType, reason: reason.trim() });
    setSubmitted(true);
  };

  return (
    <div className="max-w-[850px] mx-auto px-6 py-16 space-y-8">
      <div className="space-y-2">
        <div className="flex items-center gap-2 text-xs font-mono text-[#D92332]">
          <ShieldCheck className="w-4 h-4" />
          <span>Conformité RGPD &amp; Protection des données</span>
        </div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Politique de confidentialité</h1>
      </div>

      <div className="bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-4 text-sm text-[#9297A1] leading-relaxed">
        <p>
          {settings.companyName} collecte uniquement les informations strictement nécessaires à l’analyse des demandes
          de devis et à la prospection commerciale B2B légitime. Les demandes soumises via nos formulaires ne sont
          jamais rendues publiques.
        </p>
        <p>
          Conformément au RGPD et aux réglementations applicables, vous disposez d’un droit d’accès, de rectification,
          d’opposition à la prospection et de suppression de vos données.
        </p>
      </div>

      <form
        onSubmit={handleSuppression}
        className="bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-4"
      >
        <h2 className="font-display text-lg font-semibold">Exercer vos droits (Désinscription / Suppression)</h2>
        {submitted ? (
          <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            <span>Votre demande a été enregistrée et sera traitée par notre équipe sous 48h.</span>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Votre adresse e-mail"
              className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
            />
            <select
              value={requestType}
              onChange={(e) => setRequestType(e.target.value as 'unsubscribe' | 'delete_data')}
              className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
            >
              <option value="unsubscribe">Opposition à la prospection / Désinscription</option>
              <option value="delete_data">Suppression complète de mes données</option>
            </select>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Précisions facultatives..."
              className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
            />
            <button type="submit" className="px-4 py-2 bg-[#D92332] text-white rounded font-medium">
              Soumettre la demande
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

export function PublicThankYouPage({ settings }: { settings: PlatformSettings }) {
  const location = useLocation();
  const state = (location.state as { referenceCode?: string; company?: string } | null) || {};
  const waUrl = buildWaMeUrl(
    settings.whatsappE164 || BRAND.defaultWhatsappE164,
    `Bonjour 3ADev Innovation, je viens de soumettre une demande de projet${
      state.referenceCode ? ` (Réf: ${state.referenceCode})` : ''
    }.`
  );

  return (
    <div className="max-w-lg mx-auto px-6 py-20 text-center space-y-6">
      <div className="mx-auto w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
        <CheckCircle2 className="w-6 h-6" />
      </div>
      <div className="space-y-2">
        <h1 className="font-display text-2xl font-bold">Demande enregistrée avec succès</h1>
        {state.referenceCode && (
          <div className="font-mono text-sm text-[#D92332]">Référence : {state.referenceCode}</div>
        )}
        <p className="text-sm text-[#9297A1]">
          Notre équipe technique et commerciale analyse votre besoin et vous répondra rapidement.
        </p>
      </div>
      <div className="flex flex-wrap justify-center gap-3">
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="px-5 py-2.5 bg-[#D92332] hover:bg-[#B91F2C] text-white text-xs font-medium rounded-md inline-flex items-center gap-2"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Accélérer via WhatsApp</span>
        </a>
        <Link
          to="/public"
          className="px-5 py-2.5 bg-[#191B20] border border-[#30323A] text-xs font-medium rounded-md"
        >
          Retour à l’accueil
        </Link>
      </div>
    </div>
  );
}
