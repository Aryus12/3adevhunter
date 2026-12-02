import { isGeminiConfigured, searchRealOpportunitiesWithGeminiGrounding, structureExternalSearchResults } from './geminiService.ts';
import type { DiscoveredOpportunity } from '../shared/types.ts';

export type ConnectorKey =
  | 'gemini_search'
  | 'brave_search'
  | 'tavily_search'
  | 'google_places'
  | 'public_rfp'
  | 'resend_email'
  | 'whatsapp_cloud';

export interface ConnectorStatus {
  key: ConnectorKey;
  name: string;
  category: 'search' | 'ai' | 'email' | 'whatsapp';
  configured: boolean;
  statusLabel: string;
  envVar: string;
  description: string;
}

export interface ConnectorRunLog {
  connector: string;
  status: 'ok' | 'config_required' | 'error';
  count: number;
  message: string;
}

export function getConnectorStatuses(): ConnectorStatus[] {
  return [
    {
      key: 'gemini_search',
      name: 'Hunter AI + Google Search Grounding',
      category: 'ai',
      configured: isGeminiConfigured(),
      statusLabel: isGeminiConfigured() ? 'Connecté' : 'Configuration requise',
      envVar: 'GEMINI_API_KEY',
      description: 'Moteur IA Gemini avec ancrage web Google Search en temps réel pour découvrir et qualifier des entreprises.',
    },
    {
      key: 'brave_search',
      name: 'Brave Search API',
      category: 'search',
      configured: Boolean(process.env.BRAVE_SEARCH_API_KEY),
      statusLabel: process.env.BRAVE_SEARCH_API_KEY ? 'Connecté' : 'Configuration requise',
      envVar: 'BRAVE_SEARCH_API_KEY',
      description: 'Recherche web mondiale indépendante sur sites d’entreprises, annonces et répertoires publics.',
    },
    {
      key: 'tavily_search',
      name: 'Tavily Search API',
      category: 'search',
      configured: Boolean(process.env.TAVILY_API_KEY),
      statusLabel: process.env.TAVILY_API_KEY ? 'Connecté' : 'Configuration requise',
      envVar: 'TAVILY_API_KEY',
      description: 'Moteur de recherche orienté agents IA pour extraire des opportunités et pages d’appels d’offres.',
    },
    {
      key: 'google_places',
      name: 'Google Places API',
      category: 'search',
      configured: Boolean(process.env.GOOGLE_PLACES_API_KEY),
      statusLabel: process.env.GOOGLE_PLACES_API_KEY ? 'Connecté' : 'Configuration requise',
      envVar: 'GOOGLE_PLACES_API_KEY',
      description: 'Découverte d’entreprises locales par pays, ville et secteur (présence ou absence de site web).',
    },
    {
      key: 'public_rfp',
      name: 'Sources publiques d’appels d’offres & RFP',
      category: 'search',
      configured: isGeminiConfigured() || Boolean(process.env.BRAVE_SEARCH_API_KEY || process.env.TAVILY_API_KEY),
      statusLabel:
        isGeminiConfigured() || Boolean(process.env.BRAVE_SEARCH_API_KEY || process.env.TAVILY_API_KEY)
          ? 'Connecté'
          : 'Configuration requise',
      envVar: 'GEMINI_API_KEY / BRAVE_SEARCH_API_KEY / TAVILY_API_KEY',
      description: 'Agrégateur de signaux Active Buying Intent : appels d’offres IT, RFP, demandes de devis.',
    },
    {
      key: 'resend_email',
      name: 'Resend (E-mail professionnel)',
      category: 'email',
      configured: Boolean(process.env.RESEND_API_KEY),
      statusLabel: process.env.RESEND_API_KEY ? 'Connecté' : 'Configuration requise',
      envVar: 'RESEND_API_KEY',
      description: 'Envoi réel d’e-mails commerciaux personnalisés avec suivi des statuts et webhooks.',
    },
    {
      key: 'whatsapp_cloud',
      name: 'WhatsApp Business Cloud API',
      category: 'whatsapp',
      configured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
      statusLabel:
        process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
          ? 'Connecté'
          : 'Configuration requise (lien wa.me actif)',
      envVar: 'WHATSAPP_ACCESS_TOKEN & WHATSAPP_PHONE_NUMBER_ID',
      description: 'Envoi officiel via Meta Cloud API et réception des réponses par webhook.',
    },
  ];
}

async function queryBraveSearch(query: string, count: number): Promise<Array<{ title: string; url: string; snippet: string; connector: string; publishedDate?: string }>> {
  const apiKey = process.env.BRAVE_SEARCH_API_KEY;
  if (!apiKey) return [];
  const url = `https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&count=${Math.min(count, 20)}`;
  const resp = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'X-Subscription-Token': apiKey,
    },
    signal: AbortSignal.timeout(12000),
  });
  if (!resp.ok) {
    throw new Error(`Brave Search HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as {
    web?: { results?: Array<{ title?: string; url?: string; description?: string; age?: string }> };
  };
  return (data.web?.results || [])
    .filter((r) => r.url && r.title)
    .map((r) => ({
      title: r.title || '',
      url: r.url || '',
      snippet: r.description || '',
      connector: 'Brave Search API',
      publishedDate: r.age || '',
    }));
}

async function queryTavilySearch(query: string, count: number): Promise<Array<{ title: string; url: string; snippet: string; connector: string; publishedDate?: string }>> {
  const apiKey = process.env.TAVILY_API_KEY;
  if (!apiKey) return [];
  const resp = await fetch('https://api.tavily.com/search', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      api_key: apiKey,
      query,
      max_results: Math.min(count, 15),
      search_depth: 'basic',
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!resp.ok) {
    throw new Error(`Tavily HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as {
    results?: Array<{ title?: string; url?: string; content?: string; published_date?: string }>;
  };
  return (data.results || [])
    .filter((r) => r.url && r.title)
    .map((r) => ({
      title: r.title || '',
      url: r.url || '',
      snippet: r.content || '',
      connector: 'Tavily API',
      publishedDate: r.published_date || '',
    }));
}

async function queryGooglePlaces(query: string, count: number): Promise<Array<{ title: string; url: string; snippet: string; connector: string }>> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey) return [];
  const resp = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': apiKey,
      'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.websiteUri,places.nationalPhoneNumber,places.googleMapsUri,places.primaryTypeDisplayName',
    },
    body: JSON.stringify({
      textQuery: query,
      pageSize: Math.min(count, 20),
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!resp.ok) {
    throw new Error(`Google Places HTTP ${resp.status}`);
  }
  const data = (await resp.json()) as {
    places?: Array<{
      displayName?: { text?: string };
      formattedAddress?: string;
      websiteUri?: string;
      nationalPhoneNumber?: string;
      googleMapsUri?: string;
      primaryTypeDisplayName?: { text?: string };
    }>;
  };
  return (data.places || []).map((p) => ({
    title: p.displayName?.text || 'Entreprise',
    url: p.websiteUri || p.googleMapsUri || '',
    snippet: `Adresse: ${p.formattedAddress || 'N/A'} | Type: ${p.primaryTypeDisplayName?.text || 'Entreprise'} | Tél: ${p.nationalPhoneNumber || 'Non renseigné'} | Site: ${p.websiteUri || 'Aucun site détecté'}`,
    connector: 'Google Places API',
  }));
}

export async function runMultiSourceHunterSearch(params: {
  query: string;
  country?: string;
  continent?: string;
  city?: string;
  sector?: string;
  service?: string;
  opportunityType?: string;
  intentMode?: 'active_intent' | 'discovery' | 'hybrid';
  language?: string;
  maxResults: number;
  selectedSources: string[];
  activeServices: string[];
}): Promise<{
  opportunities: DiscoveredOpportunity[];
  logs: ConnectorRunLog[];
  sourcesUsed: string[];
}> {
  const logs: ConnectorRunLog[] = [];
  const sourcesUsed: string[] = [];
  const opportunities: DiscoveredOpportunity[] = [];
  const seenKeys = new Set<string>();

  const addUnique = (items: DiscoveredOpportunity[]) => {
    for (const item of items) {
      const key = `${item.companyName.toLowerCase().trim()}|${(item.website || item.originalUrl).toLowerCase().trim()}`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        opportunities.push(item);
      }
    }
  };

  const wantsAll = !params.selectedSources?.length;
  const shouldRun = (key: string) => wantsAll || params.selectedSources.includes(key);

  const locationStr = [params.city, params.country, params.continent].filter(Boolean).join(' ');
  const fullQuery = [params.query, locationStr, params.sector].filter(Boolean).join(' ').trim();
  const intentSuffix =
    params.intentMode === 'active_intent'
      ? ' ("recherche prestataire" OR "appel d\'offres" OR "looking for web developer" OR "request for proposal")'
      : '';

  // 1. Brave Search API
  if (shouldRun('brave_search')) {
    if (!process.env.BRAVE_SEARCH_API_KEY) {
      logs.push({
        connector: 'Brave Search API',
        status: 'config_required',
        count: 0,
        message: 'Configuration requise : BRAVE_SEARCH_API_KEY absent.',
      });
    } else {
      try {
        const rawBrave = await queryBraveSearch(`${fullQuery}${intentSuffix}`, params.maxResults);
        if (rawBrave.length && isGeminiConfigured()) {
          const structured = await structureExternalSearchResults({
            rawItems: rawBrave,
            query: params.query,
            country: params.country,
            sector: params.sector,
            activeServices: params.activeServices,
            intentMode: params.intentMode,
          });
          addUnique(structured);
          sourcesUsed.push('Brave Search API');
          logs.push({ connector: 'Brave Search API', status: 'ok', count: structured.length, message: `${structured.length} opportunités extraites.` });
        } else {
          logs.push({ connector: 'Brave Search API', status: 'ok', count: 0, message: 'Aucun résultat pertinent.' });
        }
      } catch (err) {
        logs.push({ connector: 'Brave Search API', status: 'error', count: 0, message: err instanceof Error ? err.message : 'Erreur réseau' });
      }
    }
  }

  // 2. Tavily API
  if (shouldRun('tavily_search')) {
    if (!process.env.TAVILY_API_KEY) {
      logs.push({
        connector: 'Tavily API',
        status: 'config_required',
        count: 0,
        message: 'Configuration requise : TAVILY_API_KEY absent.',
      });
    } else {
      try {
        const rawTavily = await queryTavilySearch(`${fullQuery}${intentSuffix}`, params.maxResults);
        if (rawTavily.length && isGeminiConfigured()) {
          const structured = await structureExternalSearchResults({
            rawItems: rawTavily,
            query: params.query,
            country: params.country,
            sector: params.sector,
            activeServices: params.activeServices,
            intentMode: params.intentMode,
          });
          addUnique(structured);
          sourcesUsed.push('Tavily API');
          logs.push({ connector: 'Tavily API', status: 'ok', count: structured.length, message: `${structured.length} opportunités extraites.` });
        } else {
          logs.push({ connector: 'Tavily API', status: 'ok', count: 0, message: 'Aucun résultat pertinent.' });
        }
      } catch (err) {
        logs.push({ connector: 'Tavily API', status: 'error', count: 0, message: err instanceof Error ? err.message : 'Erreur réseau' });
      }
    }
  }

  // 3. Google Places API
  if (shouldRun('google_places')) {
    if (!process.env.GOOGLE_PLACES_API_KEY) {
      logs.push({
        connector: 'Google Places API',
        status: 'config_required',
        count: 0,
        message: 'Configuration requise : GOOGLE_PLACES_API_KEY absent.',
      });
    } else {
      try {
        const rawPlaces = await queryGooglePlaces(fullQuery, params.maxResults);
        if (rawPlaces.length && isGeminiConfigured()) {
          const structured = await structureExternalSearchResults({
            rawItems: rawPlaces,
            query: params.query,
            country: params.country,
            sector: params.sector,
            activeServices: params.activeServices,
            intentMode: params.intentMode,
          });
          addUnique(structured);
          sourcesUsed.push('Google Places API');
          logs.push({ connector: 'Google Places API', status: 'ok', count: structured.length, message: `${structured.length} entreprises identifiées.` });
        } else {
          logs.push({ connector: 'Google Places API', status: 'ok', count: 0, message: 'Aucun établissement trouvé.' });
        }
      } catch (err) {
        logs.push({ connector: 'Google Places API', status: 'error', count: 0, message: err instanceof Error ? err.message : 'Erreur réseau' });
      }
    }
  }

  // 4. Gemini Search Grounding (Active primary real web search engine)
  if (shouldRun('gemini_search') || shouldRun('public_rfp')) {
    if (!isGeminiConfigured()) {
      logs.push({
        connector: 'Gemini Search Grounding',
        status: 'config_required',
        count: 0,
        message: 'Configuration requise : GEMINI_API_KEY absent.',
      });
    } else {
      try {
        const grounded = await searchRealOpportunitiesWithGeminiGrounding({
          query: params.query,
          country: params.country,
          continent: params.continent,
          city: params.city,
          sector: params.sector,
          service: params.service,
          intentMode: params.intentMode,
          language: params.language,
          maxResults: params.maxResults,
          activeServices: params.activeServices,
        });
        addUnique(grounded.opportunities);
        sourcesUsed.push('Gemini Search Grounding');
        logs.push({
          connector: 'Gemini Search Grounding',
          status: 'ok',
          count: grounded.opportunities.length,
          message: `${grounded.opportunities.length} opportunités vérifiées via ${grounded.groundingUrls.length} sources web.`,
        });
      } catch (err) {
        logs.push({
          connector: 'Gemini Search Grounding',
          status: 'error',
          count: 0,
          message: err instanceof Error ? err.message : 'Erreur Gemini Search Grounding',
        });
      }
    }
  }

  // Sort by score descending and cap to maxResults
  opportunities.sort((a, b) => b.score - a.score);
  return {
    opportunities: opportunities.slice(0, Math.min(params.maxResults || 20, 50)),
    logs,
    sourcesUsed: Array.from(new Set(sourcesUsed)),
  };
}

export async function testConnector(key: ConnectorKey): Promise<{ ok: boolean; status: string; message: string }> {
  switch (key) {
    case 'gemini_search':
      if (!isGeminiConfigured()) {
        return { ok: false, status: 'config_required', message: 'GEMINI_API_KEY non configurée dans les secrets.' };
      }
      return { ok: true, status: 'connected', message: 'Gemini API et Google Search Grounding opérationnels.' };
    case 'brave_search':
      if (!process.env.BRAVE_SEARCH_API_KEY) {
        return { ok: false, status: 'config_required', message: 'BRAVE_SEARCH_API_KEY non configurée.' };
      }
      try {
        await queryBraveSearch('3ADev Innovation', 1);
        return { ok: true, status: 'connected', message: 'Brave Search API répond normalement.' };
      } catch (e) {
        return { ok: false, status: 'error', message: e instanceof Error ? e.message : 'Échec Brave Search' };
      }
    case 'tavily_search':
      if (!process.env.TAVILY_API_KEY) {
        return { ok: false, status: 'config_required', message: 'TAVILY_API_KEY non configurée.' };
      }
      try {
        await queryTavilySearch('web development RFP', 1);
        return { ok: true, status: 'connected', message: 'Tavily API répond normalement.' };
      } catch (e) {
        return { ok: false, status: 'error', message: e instanceof Error ? e.message : 'Échec Tavily' };
      }
    case 'google_places':
      if (!process.env.GOOGLE_PLACES_API_KEY) {
        return { ok: false, status: 'config_required', message: 'GOOGLE_PLACES_API_KEY non configurée.' };
      }
      try {
        await queryGooglePlaces('software agency Paris', 1);
        return { ok: true, status: 'connected', message: 'Google Places API répond normalement.' };
      } catch (e) {
        return { ok: false, status: 'error', message: e instanceof Error ? e.message : 'Échec Google Places' };
      }
    case 'public_rfp':
      return isGeminiConfigured()
        ? { ok: true, status: 'connected', message: 'Agrégateur RFP actif via Gemini Search Grounding.' }
        : { ok: false, status: 'config_required', message: 'Nécessite GEMINI_API_KEY, BRAVE_SEARCH_API_KEY ou TAVILY_API_KEY.' };
    case 'resend_email':
      if (!process.env.RESEND_API_KEY) {
        return { ok: false, status: 'config_required', message: 'RESEND_API_KEY non configurée dans les secrets.' };
      }
      return { ok: true, status: 'connected', message: 'Clé Resend détectée côté serveur.' };
    case 'whatsapp_cloud':
      if (!process.env.WHATSAPP_ACCESS_TOKEN || !process.env.WHATSAPP_PHONE_NUMBER_ID) {
        return {
          ok: false,
          status: 'config_required',
          message: 'WHATSAPP_ACCESS_TOKEN ou WHATSAPP_PHONE_NUMBER_ID manquant. Le contact direct wa.me reste actif.',
        };
      }
      return { ok: true, status: 'connected', message: 'Identifiants WhatsApp Business Cloud API détectés.' };
  }
}
