export const BRAND = {
  name: '3ADev Client Hunter',
  company: '3ADev Innovation',
  slogan: 'Find opportunities. Connect businesses. Build solutions.',
  defaultEmail: 'aryusayi2@gmail.com',
  defaultWhatsappDisplay: '0140068605',
  defaultWhatsappCountryCode: '+229',
  defaultWhatsappE164: '2290140068605',
  defaultPublicDomain: 'leads.3adev-innovation.com',
  heroHeadlineFr: 'Votre entreprise a un défi numérique ? Nous construisons la solution.',
  heroHeadlineEn: 'Your business has a digital challenge? We build the solution.',
};

export const INITIAL_SERVICES = [
  { id: 'srv_01', name: 'Création de sites web professionnels', nameEn: 'Professional Website Development', category: 'Web & Vitrine', description: 'Conception de sites institutionnels rapides, sécurisés et optimisés SEO.', active: true, sortOrder: 1 },
  { id: 'srv_02', name: 'Sites vitrines', nameEn: 'Corporate Showcase Websites', category: 'Web & Vitrine', description: 'Sites vitrines sur mesure pour renforcer votre crédibilité et convertir vos visiteurs.', active: true, sortOrder: 2 },
  { id: 'srv_03', name: 'Plateformes e-commerce', nameEn: 'E-commerce Platforms', category: 'Commerce', description: 'Boutiques en ligne complètes avec gestion des stocks, commandes et paiements.', active: true, sortOrder: 3 },
  { id: 'srv_04', name: 'Applications web', nameEn: 'Web Applications', category: 'Ingénierie Logicielle', description: 'Applications web métier modernes, rapides et accessibles sur tout navigateur.', active: true, sortOrder: 4 },
  { id: 'srv_05', name: 'Applications mobiles Android et iOS', nameEn: 'Android & iOS Mobile Apps', category: 'Mobile', description: 'Applications natives et cross-platform fluides pour iOS et Android.', active: true, sortOrder: 5 },
  { id: 'srv_06', name: 'Logiciels de gestion', nameEn: 'Business Management Software', category: 'ERP & Gestion', description: 'Outils internes de facturation, stock, RH et pilotage opérationnel.', active: true, sortOrder: 6 },
  { id: 'srv_07', name: 'CRM sur mesure', nameEn: 'Custom CRM Systems', category: 'CRM & Ventes', description: 'Gestion de pipeline commercial, clients et automatisation des relances.', active: true, sortOrder: 7 },
  { id: 'srv_08', name: 'Systèmes de réservation', nameEn: 'Booking & Appointment Systems', category: 'Réservation', description: 'Prise de rendez-vous en ligne pour cliniques, hôtels, agences et prestataires.', active: true, sortOrder: 8 },
  { id: 'srv_09', name: 'Plateformes de paiement', nameEn: 'Payment Platforms', category: 'FinTech', description: 'Intégration de passerelles locales et internationales (Mobile Money, cartes, virements).', active: true, sortOrder: 9 },
  { id: 'srv_10', name: 'Automatisation des processus', nameEn: 'Process Automation', category: 'Automatisation', description: 'Workflows automatisés reliant vos outils métier, CRM, facturation et notifications.', active: true, sortOrder: 10 },
  { id: 'srv_11', name: "Intégration d'API", nameEn: 'API Integration', category: 'Architecture', description: 'Interconnexion sécurisée entre vos systèmes existants et des API tierces.', active: true, sortOrder: 11 },
  { id: 'srv_12', name: 'Refonte de sites web', nameEn: 'Website Redesign', category: 'Web & Vitrine', description: 'Modernisation UX/UI, performance mobile et refonte SEO de sites obsolètes.', active: true, sortOrder: 12 },
  { id: 'srv_13', name: 'Maintenance informatique et applicative', nameEn: 'IT & Application Maintenance', category: 'Support', description: 'Surveillance, mises à jour de sécurité, sauvegardes et évolutions continues.', active: true, sortOrder: 13 },
  { id: 'srv_14', name: 'Développement de solutions SaaS', nameEn: 'SaaS Product Development', category: 'SaaS', description: 'Architecture multi-tenant, abonnements et tableaux de bord évolutifs.', active: true, sortOrder: 14 },
  { id: 'srv_15', name: 'Solutions numériques sur mesure', nameEn: 'Custom Digital Solutions', category: 'Sur mesure', description: 'Développement spécifique adapté aux contraintes exactes de votre métier.', active: true, sortOrder: 15 },
  { id: 'srv_16', name: 'Conseil et accompagnement technologique', nameEn: 'Technology Consulting', category: 'Conseil', description: 'Audit technique, choix d’architecture, feuille de route et pilotage projet.', active: true, sortOrder: 16 },
  { id: 'srv_17', name: 'Conception graphique et identité numérique', nameEn: 'Graphic Design & Digital Identity', category: 'Design', description: 'Design systems, interfaces UI/UX, chartes graphiques et maquettes haute fidélité.', active: true, sortOrder: 17 },
  { id: 'srv_18', name: 'Digitalisation des entreprises', nameEn: 'Enterprise Digital Transformation', category: 'Transformation', description: 'Transition complète des processus papier ou manuels vers le numérique.', active: true, sortOrder: 18 },
];

export const LEAD_STATUSES = [
  'Nouveau',
  'À analyser',
  'Qualifié',
  'À contacter',
  'Contacté',
  'Réponse reçue',
  'Discussion en cours',
  'Devis envoyé',
  'Négociation',
  'Client gagné',
  'Perdu',
  'À relancer',
] as const;

export const INQUIRY_STATUSES = [
  'Nouvelle demande',
  'En analyse',
  'Besoin clarifié',
  'Contacté',
  'Devis à préparer',
  'Devis envoyé',
  'Négociation',
  'Acceptée',
  'Refusée',
  'Terminée',
] as const;

export const CONTINENTS = [
  'Afrique',
  'Europe',
  'Amérique du Nord',
  'Amérique du Sud',
  'Asie',
  'Moyen-Orient',
  'Océanie',
] as const;

export const COUNTRIES_BY_CONTINENT: Record<string, string[]> = {
  Afrique: [
    'Afrique du Sud', 'Algérie', 'Angola', 'Bénin', 'Botswana', 'Burkina Faso', 'Burundi',
    'Cameroun', 'Cap-Vert', 'Comores', 'Congo', 'Côte d’Ivoire', 'Djibouti', 'Égypte',
    'Érythrée', 'Eswatini', 'Éthiopie', 'Gabon', 'Gambie', 'Ghana', 'Guinée',
    'Guinée équatoriale', 'Guinée-Bissau', 'Kenya', 'Lesotho', 'Libéria', 'Libye',
    'Madagascar', 'Malawi', 'Mali', 'Maroc', 'Maurice', 'Mauritanie', 'Mozambique',
    'Namibie', 'Niger', 'Nigéria', 'Ouganda', 'République centrafricaine',
    'République démocratique du Congo', 'Rwanda', 'São Tomé-et-Principe', 'Sénégal',
    'Seychelles', 'Sierra Leone', 'Somalie', 'Soudan', 'Soudan du Sud', 'Tanzanie',
    'Tchad', 'Togo', 'Tunisie', 'Zambie', 'Zimbabwe',
  ],
  Europe: [
    'Albanie', 'Allemagne', 'Andorre', 'Autriche', 'Belgique', 'Biélorussie',
    'Bosnie-Herzégovine', 'Bulgarie', 'Chypre', 'Croatie', 'Danemark', 'Espagne',
    'Estonie', 'Finlande', 'France', 'Grèce', 'Hongrie', 'Irlande', 'Islande',
    'Italie', 'Kosovo', 'Lettonie', 'Liechtenstein', 'Lituanie', 'Luxembourg',
    'Macédoine du Nord', 'Malte', 'Moldavie', 'Monaco', 'Monténégro', 'Norvège',
    'Pays-Bas', 'Pologne', 'Portugal', 'République tchèque', 'Roumanie',
    'Royaume-Uni', 'Russie', 'Saint-Marin', 'Serbie', 'Slovaquie', 'Slovénie',
    'Suède', 'Suisse', 'Ukraine', 'Vatican',
  ],
  'Amérique du Nord': [
    'Antigua-et-Barbuda', 'Bahamas', 'Barbade', 'Belize', 'Canada', 'Costa Rica',
    'Cuba', 'Dominique', 'États-Unis', 'Grenade', 'Guatemala', 'Haïti', 'Honduras',
    'Jamaïque', 'Mexique', 'Nicaragua', 'Panama', 'République dominicaine',
    'Saint-Christophe-et-Niévès', 'Saint-Vincent-et-les-Grenadines', 'Sainte-Lucie',
    'Salvador', 'Trinité-et-Tobago',
  ],
  'Amérique du Sud': [
    'Argentine', 'Bolivie', 'Brésil', 'Chili', 'Colombie', 'Équateur', 'Guyana',
    'Paraguay', 'Pérou', 'Suriname', 'Uruguay', 'Venezuela',
  ],
  Asie: [
    'Afghanistan', 'Arménie', 'Azerbaïdjan', 'Bangladesh', 'Bhoutan', 'Birmanie',
    'Brunei', 'Cambodge', 'Chine', 'Corée du Nord', 'Corée du Sud', 'Géorgie',
    'Inde', 'Indonésie', 'Japon', 'Kazakhstan', 'Kirghizistan', 'Laos', 'Malaisie',
    'Maldives', 'Mongolie', 'Népal', 'Ouzbékistan', 'Pakistan', 'Philippines',
    'Singapour', 'Sri Lanka', 'Tadjikistan', 'Taïwan', 'Thaïlande', 'Timor oriental',
    'Turkménistan', 'Viêt Nam',
  ],
  'Moyen-Orient': [
    'Arabie saoudite', 'Bahreïn', 'Émirats arabes unis', 'Irak', 'Iran', 'Israël',
    'Jordanie', 'Koweït', 'Liban', 'Oman', 'Palestine', 'Qatar', 'Syrie', 'Turquie',
    'Yémen',
  ],
  Océanie: [
    'Australie', 'Fidji', 'Îles Marshall', 'Îles Salomon', 'Kiribati', 'Micronésie',
    'Nauru', 'Nouvelle-Zélande', 'Palaos', 'Papouasie-Nouvelle-Guinée', 'Samoa',
    'Tonga', 'Tuvalu', 'Vanuatu',
  ],
};

export const ALL_COUNTRIES: string[] = Object.values(COUNTRIES_BY_CONTINENT)
  .flat()
  .sort((a, b) => a.localeCompare(b, 'fr'));

export function getContinentForCountry(country: string): string {
  for (const [continent, list] of Object.entries(COUNTRIES_BY_CONTINENT)) {
    if (list.some((c) => c.toLowerCase() === country.toLowerCase())) {
      return continent;
    }
  }
  return 'International';
}

export const SECTORS = [
  'Santé & Cliniques',
  'Immobilier & Construction',
  'Commerce & Distribution',
  'Agroalimentaire & Agriculture',
  'Finance, Banque & Assurance',
  'Éducation & Formation',
  'Hôtellerie, Restauration & Tourisme',
  'Transport & Logistique',
  'Industrie & Énergie',
  'Services Professionnels & Juridique',
  'Technologie & Startups',
  'ONG, Institutions & Secteur Public',
  'Mode, Beauté & Retail',
  'Autre',
];

export const OPPORTUNITY_TYPES = [
  'Demande active de prestataire',
  'Appel d’offres / RFP',
  'Publication de projet',
  'Recrutement / Sous-traitance IT',
  'Entreprise sans site web',
  'Site web obsolète / Refonte',
  'Absence de réservation / e-commerce',
  'Processus manuel / Digitalisation',
];

export const EMAIL_TEMPLATES = [
  { id: 'first_contact', label: 'Première prise de contact' },
  { id: 'partnership', label: 'Proposition de partenariat' },
  { id: 'quote_reply', label: 'Réponse à une demande de devis' },
  { id: 'solution_pitch', label: "Présentation d'une solution" },
  { id: 'follow_up', label: 'Relance commerciale' },
  { id: 'rfp_response', label: "Réponse à un appel d'offres" },
];

export function normalizePhoneToWhatsApp(rawPhone: string, defaultCountryCode = '+229'): {
  valid: boolean;
  e164Digits: string;
  formattedDisplay: string;
  error?: string;
} {
  const trimmed = (rawPhone || '').trim();
  if (!trimmed) {
    return { valid: false, e164Digits: '', formattedDisplay: '', error: 'Numéro vide' };
  }
  let cleaned = trimmed.replace(/[\s().-]/g, '');
  if (cleaned.startsWith('00')) {
    cleaned = '+' + cleaned.slice(2);
  }
  if (!cleaned.startsWith('+')) {
    const rawDigits = cleaned.replace(/\D/g, '');
    if (rawDigits.length < 6) {
      return {
        valid: false,
        e164Digits: rawDigits,
        formattedDisplay: trimmed,
        error: 'Numéro trop court (minimum 6 chiffres locaux)',
      };
    }
    const codeDigits = defaultCountryCode.replace(/\D/g, '') || '229';
    // Keep leading 0 if country uses 10-digit national prefix like Benin (+229 01...) or Côte d'Ivoire (+225 01...)
    // Strip leading 0 only for countries like France (+33) where 06 becomes +336
    if (['33', '32', '41', '44', '1'].includes(codeDigits) && cleaned.startsWith('0')) {
      cleaned = cleaned.slice(1);
    }
    cleaned = '+' + codeDigits + cleaned;
  }
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length < 8 || digits.length > 15) {
    return {
      valid: false,
      e164Digits: digits,
      formattedDisplay: trimmed,
      error: 'Longueur internationale invalide (8 à 15 chiffres requis)',
    };
  }
  return {
    valid: true,
    e164Digits: digits,
    formattedDisplay: '+' + digits,
  };
}

export function buildWaMeUrl(e164Digits: string, message: string): string {
  const digits = e164Digits.replace(/\D/g, '');
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function getScoreClassification(score: number): {
  label: string;
  tier: 'high' | 'medium' | 'low' | 'minimal';
} {
  if (score >= 80) return { label: 'Priorité élevée', tier: 'high' };
  if (score >= 60) return { label: 'Prospect intéressant', tier: 'medium' };
  if (score >= 40) return { label: 'À approfondir', tier: 'low' };
  return { label: 'Faible priorité', tier: 'minimal' };
}
