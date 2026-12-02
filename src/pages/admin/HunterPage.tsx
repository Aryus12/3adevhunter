import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ExternalLink,
  Flame,
  History,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Target,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/apiClient';
import {
  createNotification,
  createSearchJob,
  formatFirestoreDate,
  saveDiscoveredOpportunities,
  saveSearchLogs,
  updateSearchJob,
} from '../../lib/firestoreRepo';
import {
  ALL_COUNTRIES,
  CONTINENTS,
  COUNTRIES_BY_CONTINENT,
  getScoreClassification,
  OPPORTUNITY_TYPES,
  SECTORS,
} from '../../shared/constants';
import type { DiscoveredOpportunity, SearchJobRecord, ServiceItem } from '../../shared/types';

interface HunterPageProps {
  initialTab?: 'search' | 'results' | 'history';
  services: ServiceItem[];
  searchJobs: SearchJobRecord[];
}

const PRESET_PROMPTS = [
  'Trouve 20 entreprises en France qui recherchent actuellement un prestataire pour développer leur site e-commerce.',
  'Identifie des cliniques au Sénégal qui ont besoin d’une solution de gestion de rendez-vous.',
  'Recherche des appels d’offres de développement web en Afrique francophone.',
  'Cherche des entreprises au Canada qui souhaitent développer une application mobile.',
];

const CONNECTOR_OPTIONS = [
  { key: 'gemini_search', label: 'Gemini Search Grounding (Web Live)' },
  { key: 'brave_search', label: 'Brave Search API' },
  { key: 'tavily_search', label: 'Tavily API' },
  { key: 'google_places', label: 'Google Places API' },
  { key: 'public_rfp', label: 'Appels d’offres & RFP publics' },
];

export function HunterPage({ initialTab = 'search', services, searchJobs }: HunterPageProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'search' | 'results' | 'history'>(initialTab);
  const [queryText, setQueryText] = useState('');
  const [continent, setContinent] = useState('');
  const [country, setCountry] = useState('');
  const [city, setCity] = useState('');
  const [sector, setSector] = useState('');
  const [service, setService] = useState('');
  const [opportunityType, setOpportunityType] = useState('');
  const [intentMode, setIntentMode] = useState<'active_intent' | 'discovery' | 'hybrid'>('hybrid');
  const [language, setLanguage] = useState<'fr' | 'en'>('fr');
  const [maxResults, setMaxResults] = useState(15);
  const [selectedSources, setSelectedSources] = useState<string[]>(['gemini_search', 'public_rfp']);

  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [interpretedCriteria, setInterpretedCriteria] = useState<{
    searchQueries: string[];
    targetCountry: string;
    targetService: string;
  } | null>(null);
  const [results, setResults] = useState<DiscoveredOpportunity[]>([]);
  const [connectorLogs, setConnectorLogs] = useState<
    Array<{ connector: string; status: string; count: number; message: string }>
  >([]);
  const [savedIndices, setSavedIndices] = useState<Set<number>>(new Set());
  const [saveSummary, setSaveSummary] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const activeServiceNames = services.filter((s) => s.active).map((s) => s.name);
  const availableCountries = continent ? COUNTRIES_BY_CONTINENT[continent] || ALL_COUNTRIES : ALL_COUNTRIES;

  const toggleSource = (key: string) => {
    setSelectedSources((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !queryText.trim()) return;
    setRunning(true);
    setError('');
    setSaveSummary('');
    setSavedIndices(new Set());

    let jobId = '';
    try {
      jobId = await createSearchJob({
        query: queryText.trim(),
        country,
        continent,
        city,
        sector,
        service,
        opportunityType,
        intentMode,
        language,
        maxResults,
        sourcesUsed: selectedSources,
        resultsCount: 0,
        status: 'en cours',
        createdBy: user.uid,
      });

      const interpreted = await apiRequest<{
        searchQueries: string[];
        targetCountry: string;
        targetSector: string;
        targetService: string;
      }>('/api/hunter/interpret', {
        method: 'POST',
        body: JSON.stringify({
          query: queryText.trim(),
          country,
          continent,
          city,
          sector,
          service,
          opportunityType,
          intentMode,
          language,
          activeServices: activeServiceNames,
        }),
      });
      setInterpretedCriteria(interpreted);

      const searchRes = await apiRequest<{
        opportunities: DiscoveredOpportunity[];
        logs: Array<{ connector: string; status: 'ok' | 'config_required' | 'error'; count: number; message: string }>;
        sourcesUsed: string[];
      }>('/api/hunter/search', {
        method: 'POST',
        body: JSON.stringify({
          query: queryText.trim(),
          country: country || interpreted.targetCountry,
          continent,
          city,
          sector: sector || interpreted.targetSector,
          service: service || interpreted.targetService,
          opportunityType,
          intentMode,
          language,
          maxResults,
          selectedSources,
          activeServices: activeServiceNames,
        }),
      });

      setResults(searchRes.opportunities || []);
      setConnectorLogs(searchRes.logs || []);
      await saveSearchLogs(jobId, searchRes.logs || []);

      const hasErrors = searchRes.logs.some((l) => l.status === 'error');
      await updateSearchJob(jobId, {
        sourcesUsed: searchRes.sourcesUsed,
        resultsCount: searchRes.opportunities.length,
        status: hasErrors && searchRes.opportunities.length === 0 ? 'échoué' : hasErrors ? 'partiel' : 'terminé',
      });

      setTab('results');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erreur lors de la prospection.';
      setError(msg);
      if (jobId) {
        await updateSearchJob(jobId, { status: 'échoué', errorMessage: msg.slice(0, 500) }).catch(() => {});
        await createNotification({
          type: 'search_failed',
          title: 'Échec d’une recherche Hunter',
          message: msg.slice(0, 200),
          relatedId: jobId,
        }).catch(() => {});
      }
    } finally {
      setRunning(false);
    }
  };

  const handleSaveOne = async (idx: number, opp: DiscoveredOpportunity) => {
    if (!user) return;
    const res = await saveDiscoveredOpportunities({ opportunities: [opp], uid: user.uid });
    setSavedIndices((prev) => new Set(prev).add(idx));
    setSaveSummary(
      res.createdCount > 0
        ? `Prospect "${opp.companyName}" enregistré dans Firestore.`
        : `Doublon ignoré : "${opp.companyName}" existe déjà dans le CRM.`
    );
  };

  const handleSaveAll = async () => {
    if (!user || results.length === 0) return;
    const res = await saveDiscoveredOpportunities({ opportunities: results, uid: user.uid });
    setSavedIndices(new Set(results.map((_, i) => i)));
    setSaveSummary(
      `${res.createdCount} prospect(s) enregistré(s) dans Firestore, ${res.skippedDuplicates} doublon(s) ignoré(s).`
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Hunter Engine — Prospection Mondiale</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            Détection d’entreprises, d’appels d’offres et d’intentions d’achat actives en temps réel.
          </p>
        </div>

        <div className="flex items-center p-1 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-md self-start">
          <button
            onClick={() => setTab('search')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'search' ? 'bg-[#D92332] text-white' : 'text-[#6B7280] dark:text-[#9297A1]'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Recherche</span>
          </button>
          <button
            onClick={() => setTab('results')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'results' ? 'bg-[#D92332] text-white' : 'text-[#6B7280] dark:text-[#9297A1]'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Résultats ({results.length})</span>
          </button>
          <button
            onClick={() => setTab('history')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors flex items-center gap-1.5 whitespace-nowrap ${
              tab === 'history' ? 'bg-[#D92332] text-white' : 'text-[#6B7280] dark:text-[#9297A1]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>Historique ({searchJobs.length})</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-md bg-[#D92332]/10 border border-[#D92332]/40 text-sm text-red-300">
          {error}
        </div>
      )}

      {tab === 'search' && (
        <form
          onSubmit={handleSearch}
          className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-6 space-y-6"
        >
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#6B7280] dark:text-[#9297A1]">
              Recherche en langage naturel (français ou anglais)
            </label>
            <textarea
              rows={3}
              required
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Ex : Trouve 20 entreprises en France qui recherchent actuellement un prestataire pour développer leur site e-commerce."
              className="w-full px-3.5 py-2.5 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] focus:border-[#D92332] outline-none rounded-md text-sm"
            />
            <div className="flex flex-wrap gap-2 pt-1">
              {PRESET_PROMPTS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setQueryText(p)}
                  className="text-left text-[11px] px-2.5 py-1 rounded bg-[#F3F4F6] dark:bg-[#202228] border border-[#E2E4E9] dark:border-[#30323A] text-[#4B5563] dark:text-[#9297A1] hover:border-[#D92332] transition-colors"
                >
                  {p.slice(0, 68)}…
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="space-y-1">
              <label className="block text-xs text-[#6B7280] dark:text-[#9297A1]">Continent</label>
              <select
                value={continent}
                onChange={(e) => {
                  setContinent(e.target.value);
                  setCountry('');
                }}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm"
              >
                <option value="">Tous les continents</option>
                {CONTINENTS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-[#6B7280] dark:text-[#9297A1]">Pays</label>
              <select
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm"
              >
                <option value="">Monde entier / Tous pays</option>
                {availableCountries.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-[#6B7280] dark:text-[#9297A1]">Ville</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Cotonou, Paris, Dakar, Montréal..."
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-[#6B7280] dark:text-[#9297A1]">Secteur d’activité</label>
              <select
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm"
              >
                <option value="">Tous secteurs</option>
                {SECTORS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-[#6B7280] dark:text-[#9297A1]">Service 3ADev ciblé</label>
              <select
                value={service}
                onChange={(e) => setService(e.target.value)}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm"
              >
                <option value="">Tous les services actifs ({activeServiceNames.length})</option>
                {activeServiceNames.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-[#6B7280] dark:text-[#9297A1]">Type d’opportunité</label>
              <select
                value={opportunityType}
                onChange={(e) => setOpportunityType(e.target.value)}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm"
              >
                <option value="">Tous types</option>
                {OPPORTUNITY_TYPES.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-[#6B7280] dark:text-[#9297A1]">Moteur d’intention</label>
              <select
                value={intentMode}
                onChange={(e) => setIntentMode(e.target.value as 'active_intent' | 'discovery' | 'hybrid')}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm"
              >
                <option value="active_intent">Active Buying Intent (Appels d’offres &amp; Demandes)</option>
                <option value="hybrid">Hybride (Intentions + Entreprises à fort potentiel)</option>
                <option value="discovery">Découverte d’entreprises (Audit présence web)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="block text-xs text-[#6B7280] dark:text-[#9297A1]">Langue</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value as 'fr' | 'en')}
                  className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm"
                >
                  <option value="fr">Français</option>
                  <option value="en">English</option>
                </select>
              </div>
              <div className="space-y-1">
                <label className="block text-xs text-[#6B7280] dark:text-[#9297A1]">Max résultats</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={maxResults}
                  onChange={(e) => setMaxResults(Number(e.target.value))}
                  className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm font-mono"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-[#6B7280] dark:text-[#9297A1]">Connecteurs à interroger</div>
            <div className="flex flex-wrap gap-2">
              {CONNECTOR_OPTIONS.map((opt) => {
                const active = selectedSources.includes(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleSource(opt.key)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                      active
                        ? 'bg-[#D92332]/15 border-[#D92332] text-[#D92332]'
                        : 'bg-[#F9FAFB] dark:bg-[#101114] border-[#E2E4E9] dark:border-[#30323A] text-[#6B7280] dark:text-[#9297A1]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E2E4E9] dark:border-[#30323A]">
            <button
              type="submit"
              disabled={running || selectedSources.length === 0}
              className="px-5 py-2.5 bg-[#D92332] hover:bg-[#B91F2C] disabled:opacity-50 text-white text-sm font-medium rounded-md transition-colors inline-flex items-center gap-2"
            >
              {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{running ? 'Prospection & Qualification IA en cours...' : 'Lancer la prospection réelle'}</span>
            </button>
          </div>
        </form>
      )}

      {tab === 'results' && (
        <div className="space-y-4">
          {interpretedCriteria && (
            <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-4 text-xs space-y-1">
              <div className="font-medium text-[#F5F5F5]">Critères interprétés par Hunter AI</div>
              <div className="text-[#9297A1]">
                Marché : {interpretedCriteria.targetCountry} · Service : {interpretedCriteria.targetService}
              </div>
              <div className="text-[#9297A1] font-mono">
                Requêtes : {interpretedCriteria.searchQueries.join(' | ')}
              </div>
            </div>
          )}

          {connectorLogs.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {connectorLogs.map((log, i) => (
                <div
                  key={i}
                  className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-md p-3 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-medium">
                    <span>{log.connector}</span>
                    <span className="font-mono">{log.count}</span>
                  </div>
                  <div
                    className={
                      log.status === 'ok'
                        ? 'text-emerald-400'
                        : log.status === 'config_required'
                        ? 'text-amber-400'
                        : 'text-red-400'
                    }
                  >
                    {log.message}
                  </div>
                </div>
              ))}
            </div>
          )}

          {saveSummary && (
            <div className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300 flex items-center justify-between">
              <span>{saveSummary}</span>
              <Link to="/leads" className="underline font-medium">
                Ouvrir le CRM
              </Link>
            </div>
          )}

          {results.length === 0 ? (
            <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-8 text-center text-sm text-[#9297A1]">
              Aucun résultat affiché pour l’instant. Lancez une recherche dans l’onglet Recherche.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium">{results.length} opportunité(s) identifiée(s)</div>
                <button
                  onClick={handleSaveAll}
                  className="px-4 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Enregistrer tous les prospects sans doublon</span>
                </button>
              </div>

              {results.map((opp, idx) => {
                const cls = getScoreClassification(opp.score);
                const saved = savedIndices.has(idx);
                return (
                  <div
                    key={`${opp.companyName}-${idx}`}
                    className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#9297A1]">
                          {opp.buyingIntentLevel === 'confirmé' && (
                            <span className="inline-flex items-center gap-1 text-[#D92332] font-medium">
                              <Flame className="w-3.5 h-3.5" />
                              Intention d’achat confirmée
                            </span>
                          )}
                          <span>{opp.country}</span>
                          {opp.city && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{opp.city}</span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{opp.sector}</span>
                          <span aria-hidden="true">·</span>
                          <span>{opp.source}</span>
                        </div>
                        <h3 className="font-display text-lg font-semibold">{opp.companyName}</h3>
                        <p className="text-sm text-[#4B5563] dark:text-[#9297A1]">{opp.description}</p>
                      </div>

                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <div className="font-mono tabular-nums text-2xl font-bold text-[#D92332]">
                            {opp.score}/100
                          </div>
                          <div className="text-[11px] text-[#9297A1]">{cls.label}</div>
                        </div>
                        <button
                          onClick={() => handleSaveOne(idx, opp)}
                          disabled={saved}
                          className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 ${
                            saved
                              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/40'
                              : 'bg-[#202228] hover:bg-[#30323A] text-[#F5F5F5] border border-[#30323A]'
                          }`}
                        >
                          {saved ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                          <span>{saved ? 'Enregistré' : 'Ajouter au CRM'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-[#E2E4E9] dark:border-[#30323A] text-xs">
                      <div>
                        <span className="text-[#9297A1]">Besoin identifié : </span>
                        <span>{opp.identifiedNeed}</span>
                      </div>
                      <div>
                        <span className="text-[#9297A1]">Service recommandé : </span>
                        <span className="font-medium text-[#F5F5F5]">{opp.recommendedService}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#9297A1]">
                      <div className="font-mono tabular-nums">
                        Intention {opp.scoreBreakdown.buyingIntent}/30 · Service {opp.scoreBreakdown.serviceMatch}/25 ·
                        Signal {opp.scoreBreakdown.recentSignal}/15 · Contacts {opp.scoreBreakdown.verifiableContacts}/10
                      </div>
                      <div className="flex items-center gap-3">
                        {opp.website && (
                          <a
                            href={opp.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#F5F5F5] hover:text-[#D92332]"
                          >
                            <span>Site web</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                        {opp.originalUrl && (
                          <a
                            href={opp.originalUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#D92332] hover:underline"
                          >
                            <span>Source originale vérifiée</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F9FAFB] dark:bg-[#202228] border-b border-[#E2E4E9] dark:border-[#30323A] text-[#6B7280] dark:text-[#9297A1]">
                <tr>
                  <th className="py-3 px-4 font-medium">Requête</th>
                  <th className="py-3 px-4 font-medium">Cible</th>
                  <th className="py-3 px-4 font-medium">Mode</th>
                  <th className="py-3 px-4 font-medium text-right">Résultats</th>
                  <th className="py-3 px-4 font-medium">Statut</th>
                  <th className="py-3 px-4 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E4E9] dark:divide-[#30323A]">
                {searchJobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#9297A1]">
                      Aucune recherche enregistrée.
                    </td>
                  </tr>
                ) : (
                  searchJobs.map((job) => (
                    <tr key={job.id} className="hover:bg-[#F9FAFB] dark:hover:bg-[#202228]/60">
                      <td className="py-3 px-4 max-w-md truncate font-medium">{job.query}</td>
                      <td className="py-3 px-4 text-[#9297A1]">{job.country || job.continent || 'Monde'}</td>
                      <td className="py-3 px-4 font-mono">{job.intentMode || 'hybrid'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">{job.resultsCount ?? 0}</td>
                      <td className="py-3 px-4">{job.status}</td>
                      <td className="py-3 px-4 font-mono text-[#9297A1]">{formatFirestoreDate(job.createdAt)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
