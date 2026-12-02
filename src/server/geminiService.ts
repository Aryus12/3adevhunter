import { GoogleGenAI, Type } from '@google/genai';
import { getContinentForCountry, INITIAL_SERVICES } from '../shared/constants.ts';
import type { DiscoveredOpportunity, ScoreBreakdown } from '../shared/types.ts';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY non configurée dans les secrets serveur.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
}

export async function interpretNaturalSearch(params: {
  query: string;
  country?: string;
  continent?: string;
  city?: string;
  sector?: string;
  service?: string;
  opportunityType?: string;
  intentMode?: 'active_intent' | 'discovery' | 'hybrid';
  language?: string;
  activeServices?: string[];
}): Promise<{
  searchQueries: string[];
  targetCountry: string;
  targetSector: string;
  targetService: string;
  intentPhrases: string[];
}> {
  const servicesList = (params.activeServices?.length ? params.activeServices : INITIAL_SERVICES.map((s) => s.name)).join('; ');
  const ai = getClient();
  const prompt = `Tu es le moteur de requêtes de prospection B2B de 3ADev Innovation.
Transforme cette demande de prospection en critères structurés et en 3 requêtes de recherche web réalistes (en français et/ou anglais selon la langue cible).
Demande utilisateur : "${params.query}"
Filtres explicites : Pays="${params.country || ''}", Continent="${params.continent || ''}", Ville="${params.city || ''}", Secteur="${params.sector || ''}", Service="${params.service || ''}", Type="${params.opportunityType || ''}", Mode="${params.intentMode || 'hybrid'}", Langue="${params.language || 'fr'}".
Services autorisés de 3ADev : ${servicesList}.
Ne sélectionne un service recommandé que parmi la liste autorisée.
Si mode == active_intent, privilégie les signaux explicites ("recherche prestataire", "appel d'offres", "looking for web developer", "RFP", "request for proposal").`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          searchQueries: { type: Type.ARRAY, items: { type: Type.STRING } },
          targetCountry: { type: Type.STRING },
          targetSector: { type: Type.STRING },
          targetService: { type: Type.STRING },
          intentPhrases: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: ['searchQueries', 'targetCountry', 'targetSector', 'targetService', 'intentPhrases'],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? '{}').trim());
  return {
    searchQueries: Array.isArray(parsed.searchQueries) && parsed.searchQueries.length > 0 ? parsed.searchQueries : [params.query],
    targetCountry: parsed.targetCountry || params.country || 'International',
    targetSector: parsed.targetSector || params.sector || 'Multi-secteur',
    targetService: parsed.targetService || params.service || INITIAL_SERVICES[0].name,
    intentPhrases: Array.isArray(parsed.intentPhrases) ? parsed.intentPhrases : [],
  };
}

export async function searchRealOpportunitiesWithGeminiGrounding(params: {
  query: string;
  country?: string;
  continent?: string;
  city?: string;
  sector?: string;
  service?: string;
  intentMode?: 'active_intent' | 'discovery' | 'hybrid';
  language?: string;
  maxResults: number;
  activeServices: string[];
}): Promise<{
  opportunities: DiscoveredOpportunity[];
  groundingUrls: Array<{ uri: string; title: string }>;
  rawSummary: string;
}> {
  const ai = getClient();
  const limit = Math.min(Math.max(params.maxResults || 10, 1), 25);
  const locationParts = [params.city, params.country, params.continent].filter(Boolean).join(', ');
  const activeModeInstruction =
    params.intentMode === 'active_intent'
      ? `Concentre-toi EXCLUSIVEMENT sur des publications réelles d'appels d'offres, demandes de devis, recherches de prestataires ou recrutements IT exprimant un besoin explicite.`
      : `Identifie des entreprises, organisations ou appels d'offres réels correspondant au ciblage.`;

  const searchPrompt = `Effectue une recherche web réelle et vérifiable pour 3ADev Innovation.
Requête : "${params.query}"
Localisation : ${locationParts || 'Monde entier'}
Secteur : ${params.sector || 'Tous secteurs'}
Service ciblé : ${params.service || 'Services numériques'}
${activeModeInstruction}
Trouve jusqu'à ${limit} entreprises ou opportunités RÉELLES trouvées dans les résultats de recherche Google.
Pour chaque résultat trouvé, indique :
- Nom exact de l'entreprise ou de l'organisation émettrice
- URL exacte issue de la recherche
- Pays et ville
- Secteur d'activité
- Site web officiel si présent
- Description factuelle du besoin ou signal observé
- Si une intention d'achat explicite est prouvée par le texte ou s'il s'agit seulement d'un besoin potentiel.
N'INVENTE JAMAIS d'entreprise, d'email, de téléphone ou d'URL non trouvés dans les résultats réels.`;

  const groundedResp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: searchPrompt,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks = groundedResp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const groundingUrls: Array<{ uri: string; title: string }> = [];
  for (const chunk of chunks) {
    const web = (chunk as { web?: { uri?: string; title?: string } }).web;
    if (web?.uri) {
      groundingUrls.push({ uri: web.uri, title: web.title || web.uri });
    }
  }

  const rawSummary = groundedResp.text ?? '';
  if (!rawSummary.trim() && groundingUrls.length === 0) {
    return { opportunities: [], groundingUrls: [], rawSummary: '' };
  }

  // Structure strictly from grounded output and verified URLs
  const servicesList = params.activeServices.join(' | ');
  const structurePrompt = `À partir UNIQUEMENT des informations et URLs réelles ci-dessous (ne rien inventer, ne pas fabriquer de coordonnées absentes — laisser "" si non trouvé), extrais une liste structurée JSON d'opportunités (max ${limit}).
Services 3ADev autorisés (choisis uniquement parmi cette liste exacte) : ${servicesList}

Texte issu de la recherche réelle :
${rawSummary}

URLs vérifiées issues de Google Search Grounding :
${groundingUrls.map((u, i) => `${i + 1}. ${u.title} -> ${u.uri}`).join('\n')}

Règles strictes :
- Chaque entrée DOIT avoir une originalUrl présente dans les URLs vérifiées ci-dessus ou clairement citée dans le texte.
- Ne prétends JAMAIS qu'une entreprise cherche activement un prestataire ("confirmé") sauf si la source contient une demande explicite (appel d'offres, RFP, annonce). Sinon mets "probable" ou "potentiel".
- Calcule un score honnête sur 100 selon : buyingIntent (0-30), serviceMatch (0-25), recentSignal (0-15), budgetOrProject (0-10), verifiableContacts (0-10), sourceReliability (0-10).`;

  const structuredResp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: structurePrompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            companyName: { type: Type.STRING },
            country: { type: Type.STRING },
            city: { type: Type.STRING },
            sector: { type: Type.STRING },
            website: { type: Type.STRING },
            email: { type: Type.STRING },
            phone: { type: Type.STRING },
            whatsapp: { type: Type.STRING },
            originalUrl: { type: Type.STRING },
            publishedDate: { type: Type.STRING },
            description: { type: Type.STRING },
            identifiedNeed: { type: Type.STRING },
            recommendedService: { type: Type.STRING },
            opportunityType: { type: Type.STRING },
            buyingIntentLevel: { type: Type.STRING },
            confidenceLevel: { type: Type.NUMBER },
            sourceReliability: { type: Type.NUMBER },
            scoreBreakdown: {
              type: Type.OBJECT,
              properties: {
                buyingIntent: { type: Type.NUMBER },
                serviceMatch: { type: Type.NUMBER },
                recentSignal: { type: Type.NUMBER },
                budgetOrProject: { type: Type.NUMBER },
                verifiableContacts: { type: Type.NUMBER },
                sourceReliability: { type: Type.NUMBER },
              },
              required: ['buyingIntent', 'serviceMatch', 'recentSignal', 'budgetOrProject', 'verifiableContacts', 'sourceReliability'],
            },
          },
          required: ['companyName', 'country', 'originalUrl', 'description', 'identifiedNeed', 'recommendedService', 'buyingIntentLevel', 'scoreBreakdown'],
        },
      },
    },
  });

  const parsedItems = JSON.parse((structuredResp.text ?? '[]').trim());
  const opportunities: DiscoveredOpportunity[] = [];
  if (Array.isArray(parsedItems)) {
    for (const item of parsedItems.slice(0, limit)) {
      if (!item?.companyName || !item?.originalUrl) continue;
      const bd: ScoreBreakdown = {
        buyingIntent: clamp(item.scoreBreakdown?.buyingIntent ?? 10, 0, 30),
        serviceMatch: clamp(item.scoreBreakdown?.serviceMatch ?? 15, 0, 25),
        recentSignal: clamp(item.scoreBreakdown?.recentSignal ?? 5, 0, 15),
        budgetOrProject: clamp(item.scoreBreakdown?.budgetOrProject ?? 3, 0, 10),
        verifiableContacts: clamp(item.scoreBreakdown?.verifiableContacts ?? (item.email || item.phone ? 7 : 2), 0, 10),
        sourceReliability: clamp(item.scoreBreakdown?.sourceReliability ?? 7, 0, 10),
      };
      const totalScore =
        bd.buyingIntent +
        bd.serviceMatch +
        bd.recentSignal +
        bd.budgetOrProject +
        bd.verifiableContacts +
        bd.sourceReliability;
      const country = item.country || params.country || 'International';
      const intentVal = item.buyingIntentLevel === 'confirmé' || item.buyingIntentLevel === 'probable' ? item.buyingIntentLevel : 'potentiel';
      const validService = params.activeServices.includes(item.recommendedService)
        ? item.recommendedService
        : params.activeServices[0] || INITIAL_SERVICES[0].name;

      opportunities.push({
        companyName: String(item.companyName).slice(0, 200),
        country,
        continent: getContinentForCountry(country),
        city: String(item.city || '').slice(0, 100),
        sector: String(item.sector || params.sector || 'Services').slice(0, 120),
        website: sanitizeHttpUrl(item.website || ''),
        email: String(item.email || '').slice(0, 200),
        phone: String(item.phone || '').slice(0, 40),
        whatsapp: String(item.whatsapp || '').slice(0, 40),
        source: 'Gemini Search Grounding',
        originalUrl: sanitizeHttpUrl(item.originalUrl) || (groundingUrls[0]?.uri ?? ''),
        publishedDate: String(item.publishedDate || '').slice(0, 64),
        description: String(item.description || '').slice(0, 4000),
        identifiedNeed: String(item.identifiedNeed || '').slice(0, 1000),
        recommendedService: validService,
        opportunityType: String(item.opportunityType || 'Opportunité détectée').slice(0, 120),
        buyingIntentLevel: intentVal,
        score: clamp(totalScore, 0, 100),
        confidenceLevel: clamp(item.confidenceLevel ?? 75, 0, 100),
        sourceReliability: clamp(item.sourceReliability ?? 80, 0, 100),
        scoreBreakdown: bd,
      });
    }
  }

  return { opportunities, groundingUrls, rawSummary };
}

export async function structureExternalSearchResults(params: {
  rawItems: Array<{ title: string; url: string; snippet: string; connector: string; publishedDate?: string }>;
  query: string;
  country?: string;
  sector?: string;
  activeServices: string[];
  intentMode?: 'active_intent' | 'discovery' | 'hybrid';
}): Promise<DiscoveredOpportunity[]> {
  if (!params.rawItems.length) return [];
  const ai = getClient();
  const servicesList = params.activeServices.join(' | ');
  const prompt = `Analyse ces résultats réels issus de connecteurs web (${params.rawItems.map((r) => r.connector).join(', ')}) pour 3ADev Innovation.
Requête : "${params.query}" | Pays cible : "${params.country || 'Monde'}" | Mode : "${params.intentMode || 'hybrid'}".
Services 3ADev autorisés uniquement : ${servicesList}.

Résultats bruts vérifiés :
${params.rawItems
  .map(
    (r, idx) =>
      `[${idx + 1}] Source: ${r.connector}\nTitre: ${r.title}\nURL: ${r.url}\nDate: ${r.publishedDate || 'inconnue'}\nExtrait: ${r.snippet}`
  )
  .join('\n\n')}

Règles strictes :
- Ne crée une fiche que pour de vraies entreprises ou opportunités identifiables dans les résultats ci-dessus.
- Conserve l'URL exacte du résultat source dans originalUrl.
- Ne fabrique jamais d'email ni de téléphone absents du texte (laisse "").
- Choisis recommendedService EXCLUSIVEMENT dans la liste autorisée.`;

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            companyName: { type: Type.STRING },
            country: { type: Type.STRING },
            city: { type: Type.STRING },
            sector: { type: Type.STRING },
            website: { type: Type.STRING },
            source: { type: Type.STRING },
            originalUrl: { type: Type.STRING },
            publishedDate: { type: Type.STRING },
            description: { type: Type.STRING },
            identifiedNeed: { type: Type.STRING },
            recommendedService: { type: Type.STRING },
            opportunityType: { type: Type.STRING },
            buyingIntentLevel: { type: Type.STRING },
            confidenceLevel: { type: Type.NUMBER },
            sourceReliability: { type: Type.NUMBER },
            scoreBreakdown: {
              type: Type.OBJECT,
              properties: {
                buyingIntent: { type: Type.NUMBER },
                serviceMatch: { type: Type.NUMBER },
                recentSignal: { type: Type.NUMBER },
                budgetOrProject: { type: Type.NUMBER },
                verifiableContacts: { type: Type.NUMBER },
                sourceReliability: { type: Type.NUMBER },
              },
              required: ['buyingIntent', 'serviceMatch', 'recentSignal', 'budgetOrProject', 'verifiableContacts', 'sourceReliability'],
            },
          },
          required: ['companyName', 'originalUrl', 'description', 'identifiedNeed', 'recommendedService', 'buyingIntentLevel', 'scoreBreakdown'],
        },
      },
    },
  });

  const parsed = JSON.parse((resp.text ?? '[]').trim());
  if (!Array.isArray(parsed)) return [];
  return parsed.map((item) => {
    const bd: ScoreBreakdown = {
      buyingIntent: clamp(item.scoreBreakdown?.buyingIntent ?? 10, 0, 30),
      serviceMatch: clamp(item.scoreBreakdown?.serviceMatch ?? 12, 0, 25),
      recentSignal: clamp(item.scoreBreakdown?.recentSignal ?? 5, 0, 15),
      budgetOrProject: clamp(item.scoreBreakdown?.budgetOrProject ?? 2, 0, 10),
      verifiableContacts: clamp(item.scoreBreakdown?.verifiableContacts ?? 2, 0, 10),
      sourceReliability: clamp(item.scoreBreakdown?.sourceReliability ?? 7, 0, 10),
    };
    const score =
      bd.buyingIntent +
      bd.serviceMatch +
      bd.recentSignal +
      bd.budgetOrProject +
      bd.verifiableContacts +
      bd.sourceReliability;
    const country = item.country || params.country || 'International';
    const validService = params.activeServices.includes(item.recommendedService)
      ? item.recommendedService
      : params.activeServices[0] || INITIAL_SERVICES[0].name;

    return {
      companyName: String(item.companyName || 'Entreprise identifiée').slice(0, 200),
      country,
      continent: getContinentForCountry(country),
      city: String(item.city || '').slice(0, 100),
      sector: String(item.sector || params.sector || 'Services').slice(0, 120),
      website: sanitizeHttpUrl(item.website || ''),
      email: '',
      phone: '',
      whatsapp: '',
      source: String(item.source || 'Connecteur Web').slice(0, 120),
      originalUrl: sanitizeHttpUrl(item.originalUrl),
      publishedDate: String(item.publishedDate || '').slice(0, 64),
      description: String(item.description || '').slice(0, 4000),
      identifiedNeed: String(item.identifiedNeed || '').slice(0, 1000),
      recommendedService: validService,
      opportunityType: String(item.opportunityType || 'Signal détecté').slice(0, 120),
      buyingIntentLevel:
        item.buyingIntentLevel === 'confirmé' || item.buyingIntentLevel === 'probable'
          ? item.buyingIntentLevel
          : 'potentiel',
      score: clamp(score, 0, 100),
      confidenceLevel: clamp(item.confidenceLevel ?? 70, 0, 100),
      sourceReliability: clamp(item.sourceReliability ?? 75, 0, 100),
      scoreBreakdown: bd,
    };
  });
}

export async function analyzeLeadWithGemini(params: {
  lead: Record<string, unknown>;
  websiteAudit?: Record<string, unknown> | null;
  activeServices: string[];
  language?: string;
}) {
  const ai = getClient();
  const servicesList = params.activeServices.join(' | ');
  const lang = params.language === 'en' ? 'English' : 'Français';

  const prompt = `Tu es Hunter AI, l'analyste commercial senior de 3ADev Innovation (Find opportunities. Connect businesses. Build solutions).
Analyse ce prospect uniquement à partir des faits fournis ci-dessous et produis une qualification commerciale complète en ${lang}.

Données du prospect :
${JSON.stringify(params.lead, null, 2)}

Diagnostic technique non intrusif du site web :
${params.websiteAudit ? JSON.stringify(params.websiteAudit, null, 2) : 'Aucun audit site disponible'}

Services commercialisés par 3ADev (tu DOIS choisir recommendedService exclusivement parmi ceux-ci) :
${servicesList}

Consignes de rigueur :
- Explique explicitement les preuves utilisées dans "evidence".
- Ne prétends jamais détecter de problèmes techniques non présents dans les données ci-dessus.
- Distingue besoin explicite (confirmé par la source) et besoin probable.
- Rédige un brouillon d'e-mail professionnel court et contextualisé + un message WhatsApp professionnel et humain.
- Calcule scoreBreakdown : buyingIntent (0-30), serviceMatch (0-25), recentSignal (0-15), budgetOrProject (0-10), verifiableContacts (0-10), sourceReliability (0-10).`;

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          summary: { type: Type.STRING },
          explicitNeed: { type: Type.STRING },
          probableNeed: { type: Type.STRING },
          observableIssues: { type: Type.ARRAY, items: { type: Type.STRING } },
          recommendedService: { type: Type.STRING },
          salesArgument: { type: Type.STRING },
          valueProposition: { type: Type.STRING },
          personalizedEmailDraft: { type: Type.STRING },
          personalizedWhatsappDraft: { type: Type.STRING },
          recommendedChannel: { type: Type.STRING },
          nextAction: { type: Type.STRING },
          evidence: { type: Type.ARRAY, items: { type: Type.STRING } },
          confidence: { type: Type.NUMBER },
          scoreBreakdown: {
            type: Type.OBJECT,
            properties: {
              buyingIntent: { type: Type.NUMBER },
              serviceMatch: { type: Type.NUMBER },
              recentSignal: { type: Type.NUMBER },
              budgetOrProject: { type: Type.NUMBER },
              verifiableContacts: { type: Type.NUMBER },
              sourceReliability: { type: Type.NUMBER },
            },
            required: ['buyingIntent', 'serviceMatch', 'recentSignal', 'budgetOrProject', 'verifiableContacts', 'sourceReliability'],
          },
        },
        required: [
          'summary',
          'explicitNeed',
          'probableNeed',
          'observableIssues',
          'recommendedService',
          'salesArgument',
          'valueProposition',
          'personalizedEmailDraft',
          'personalizedWhatsappDraft',
          'recommendedChannel',
          'nextAction',
          'evidence',
          'confidence',
          'scoreBreakdown',
        ],
      },
    },
  });

  const data = JSON.parse((resp.text ?? '{}').trim());
  const bd: ScoreBreakdown = {
    buyingIntent: clamp(data.scoreBreakdown?.buyingIntent ?? 10, 0, 30),
    serviceMatch: clamp(data.scoreBreakdown?.serviceMatch ?? 15, 0, 25),
    recentSignal: clamp(data.scoreBreakdown?.recentSignal ?? 5, 0, 15),
    budgetOrProject: clamp(data.scoreBreakdown?.budgetOrProject ?? 3, 0, 10),
    verifiableContacts: clamp(data.scoreBreakdown?.verifiableContacts ?? 4, 0, 10),
    sourceReliability: clamp(data.scoreBreakdown?.sourceReliability ?? 7, 0, 10),
  };
  const totalScore =
    bd.buyingIntent +
    bd.serviceMatch +
    bd.recentSignal +
    bd.budgetOrProject +
    bd.verifiableContacts +
    bd.sourceReliability;
  const validService = params.activeServices.includes(data.recommendedService)
    ? data.recommendedService
    : params.activeServices[0] || INITIAL_SERVICES[0].name;

  return {
    ...data,
    recommendedService: validService,
    scoreBreakdown: bd,
    totalScore: clamp(totalScore, 0, 100),
    confidence: clamp(data.confidence ?? 75, 0, 100),
  };
}

export async function analyzeInquiryWithGemini(params: {
  inquiry: Record<string, unknown>;
  activeServices: string[];
}) {
  const ai = getClient();
  const prompt = `Analyse cette demande entrante reçue sur la plateforme publique de 3ADev Innovation.
Demande : ${JSON.stringify(params.inquiry, null, 2)}
Services 3ADev autorisés : ${params.activeServices.join(' | ')}.
Fournis :
1. aiSummary : synthèse structurée du besoin, des enjeux et des points à clarifier.
2. aiProposal : proposition commerciale personnalisée (approche technique, livrables, estimation indicative de phasage, prochaine étape) prête à être envoyée au client.`;

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          aiSummary: { type: Type.STRING },
          aiProposal: { type: Type.STRING },
          recommendedService: { type: Type.STRING },
        },
        required: ['aiSummary', 'aiProposal', 'recommendedService'],
      },
    },
  });
  return JSON.parse((resp.text ?? '{}').trim());
}

export async function generateOutreachDraft(params: {
  lead: Record<string, unknown>;
  channel: 'email' | 'whatsapp';
  templateType: string;
  language?: string;
  senderName?: string;
}) {
  const ai = getClient();
  const lang = params.language === 'en' ? 'English' : 'Français';
  const prompt = `Rédige un message ${params.channel === 'email' ? 'e-mail B2B' : 'WhatsApp professionnel'} court, direct, personnalisé et sans jargon générique pour 3ADev Innovation.
Type de modèle : ${params.templateType}
Langue : ${lang}
Expéditeur : ${params.senderName || '3ADev Innovation'}
Données vérifiées du prospect :
${JSON.stringify(params.lead, null, 2)}
Règles : Mentionne un fait précis issu des données du prospect (besoin, secteur, pays ou site). Ne fais aucune promesse inventée.`;

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          subject: { type: Type.STRING },
          body: { type: Type.STRING },
        },
        required: ['subject', 'body'],
      },
    },
  });
  return JSON.parse((resp.text ?? '{}').trim());
}

export async function runSalesAssistantChat(params: {
  message: string;
  history: Array<{ role: 'user' | 'assistant'; content: string }>;
  leadsContext: Array<Record<string, unknown>>;
  inquiriesContext: Array<Record<string, unknown>>;
  activeServices: string[];
}) {
  const ai = getClient();
  const systemInstruction = `Tu es Hunter AI, l'assistant commercial stratégique de 3ADev Innovation.
Slogan : Find opportunities. Connect businesses. Build solutions.
Tu travailles UNIQUEMENT à partir des données réelles de Firestore fournies dans le contexte ci-dessous.
Si un prospect n'est pas dans la base ou si aucune donnée ne correspond, dis-le honnêtement et recommande de lancer une recherche dans Hunter Engine. N'INVENTE JAMAIS d'entreprises, de chiffres ou de prospects.
Services actifs de 3ADev Innovation : ${params.activeServices.join(', ')}.`;

  const contextBlock = `Données actuelles du CRM (max 40 prospects récents/prioritaires) :
${JSON.stringify(params.leadsContext.slice(0, 40), null, 2)}

Demandes entrantes récentes :
${JSON.stringify(params.inquiriesContext.slice(0, 15), null, 2)}

Historique récent de conversation :
${params.history.slice(-8).map((m) => `${m.role === 'user' ? 'Admin' : 'Hunter AI'}: ${m.content}`).join('\n')}

Question de l'administrateur : ${params.message}`;

  const resp = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: contextBlock,
    config: {
      systemInstruction,
    },
  });

  return resp.text ?? 'Aucune réponse générée.';
}

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.max(min, Math.min(max, Math.round(val)));
}

export function sanitizeHttpUrl(url: string): string {
  try {
    const trimmed = url.trim();
    if (!trimmed) return '';
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString().slice(0, 1000);
    }
    return '';
  } catch {
    return '';
  }
}
