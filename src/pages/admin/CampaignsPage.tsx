import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Copy, Loader2, Pause, Play, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/apiClient';
import {
  createCampaign,
  deleteCampaign,
  saveDiscoveredOpportunities,
  updateCampaign,
} from '../../lib/firestoreRepo';
import { ALL_COUNTRIES, CONTINENTS, SECTORS } from '../../shared/constants';
import type { Campaign, DiscoveredOpportunity, ServiceItem } from '../../shared/types';

export function CampaignsPage({ campaigns, services }: { campaigns: Campaign[]; services: ServiceItem[] }) {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [showCreate, setShowCreate] = useState(false);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  const [form, setForm] = useState({
    name: '',
    description: '',
    continent: 'Afrique',
    country: 'Bénin',
    sector: SECTORS[1],
    needType: services[0]?.name || '',
    language: 'fr',
    frequency: 'manuel' as 'manuel' | 'quotidien' | 'hebdomadaire',
    resultLimit: 15,
  });

  const activeServiceNames = services.filter((s) => s.active).map((s) => s.name);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    await createCampaign({
      ...form,
      sources: ['gemini_search', 'public_rfp'],
      status: 'active',
      resultsCount: 0,
      qualifiedCount: 0,
      avgScore: 0,
      createdBy: user.uid,
    });
    setShowCreate(false);
    setForm({ ...form, name: '', description: '' });
  };

  const handleRunCampaign = async (c: Campaign) => {
    if (!user) return;
    setRunningId(c.id);
    setFeedback('');
    try {
      const searchRes = await apiRequest<{ opportunities: DiscoveredOpportunity[] }>('/api/hunter/search', {
        method: 'POST',
        body: JSON.stringify({
          query: `${c.name} ${c.sector || ''} ${c.needType || ''} ${c.country}`,
          country: c.country,
          continent: c.continent,
          sector: c.sector,
          service: c.needType,
          intentMode: 'hybrid',
          language: c.language || 'fr',
          maxResults: c.resultLimit || 15,
          selectedSources: c.sources || ['gemini_search'],
          activeServices: activeServiceNames,
        }),
      });

      const saved = await saveDiscoveredOpportunities({
        opportunities: searchRes.opportunities,
        uid: user.uid,
        campaignId: c.id,
      });

      const scores = searchRes.opportunities.map((o) => o.score);
      const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : c.avgScore || 0;
      const qualifiedNew = searchRes.opportunities.filter((o) => o.score >= 60).length;

      await updateCampaign(c.id, {
        resultsCount: (c.resultsCount || 0) + saved.createdCount,
        qualifiedCount: (c.qualifiedCount || 0) + qualifiedNew,
        avgScore,
        lastRunAt: new Date().toISOString(),
        status: 'active',
      });

      setFeedback(
        `Campagne "${c.name}" exécutée : ${saved.createdCount} nouveaux prospects, ${saved.skippedDuplicates} doublon(s) ignoré(s).`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Erreur d’exécution');
    } finally {
      setRunningId(null);
    }
  };

  const selected = id ? campaigns.find((c) => c.id === id) : null;
  if (id && selected) {
    return (
      <div className="space-y-4">
        <Link to="/campaigns" className="text-xs text-[#9297A1] hover:underline">
          ← Retour aux campagnes
        </Link>
        <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-bold">{selected.name}</h1>
            <button
              onClick={() => handleRunCampaign(selected)}
              disabled={runningId === selected.id}
              className="px-4 py-2 bg-[#D92332] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
            >
              {runningId === selected.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
              <span>Relancer la campagne</span>
            </button>
          </div>
          <p className="text-sm text-[#9297A1]">{selected.description}</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs pt-3 border-t border-[#30323A]">
            <div>
              <div className="text-[#9297A1]">Cible</div>
              <div className="font-medium">{selected.country} · {selected.sector}</div>
            </div>
            <div>
              <div className="text-[#9297A1]">Prospects trouvés</div>
              <div className="font-mono text-lg font-bold">{selected.resultsCount || 0}</div>
            </div>
            <div>
              <div className="text-[#9297A1]">Qualifiés</div>
              <div className="font-mono text-lg font-bold">{selected.qualifiedCount || 0}</div>
            </div>
            <div>
              <div className="text-[#9297A1]">Score moyen</div>
              <div className="font-mono text-lg font-bold text-[#D92332]">{selected.avgScore || 0}/100</div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Campagnes de recherche Outbound</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            Automatisez et comparez vos axes de prospection internationaux sans doublons.
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="px-4 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5 self-start"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Nouvelle campagne</span>
        </button>
      </div>

      {feedback && (
        <div className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300">
          {feedback}
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-4 text-xs"
        >
          <div className="font-display text-base font-semibold">Configurer une campagne de recherche</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              placeholder="Nom (ex: Agences immobilières au Bénin)"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            />
            <select
              value={form.continent}
              onChange={(e) => setForm({ ...form, continent: e.target.value })}
              className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            >
              {CONTINENTS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            >
              {ALL_COUNTRIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              value={form.sector}
              onChange={(e) => setForm({ ...form, sector: e.target.value })}
              className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            >
              {SECTORS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={form.needType}
              onChange={(e) => setForm({ ...form, needType: e.target.value })}
              className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            >
              {activeServiceNames.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={form.frequency}
              onChange={(e) => setForm({ ...form, frequency: e.target.value as 'manuel' | 'quotidien' | 'hebdomadaire' })}
              className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            >
              <option value="manuel">Fréquence : Manuelle</option>
              <option value="quotidien">Fréquence : Quotidienne</option>
              <option value="hebdomadaire">Fréquence : Hebdomadaire</option>
            </select>
          </div>
          <textarea
            rows={2}
            placeholder="Description / critères complémentaires..."
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
          />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-3 py-1.5 border border-[#30323A] rounded">
              Annuler
            </button>
            <button type="submit" className="px-4 py-1.5 bg-[#D92332] text-white rounded font-medium">
              Créer la campagne
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {campaigns.length === 0 ? (
          <div className="md:col-span-2 bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-8 text-center text-sm text-[#9297A1]">
            Aucune campagne créée. Créez votre première campagne ciblée par pays et secteur.
          </div>
        ) : (
          campaigns.map((c) => (
            <div key={c.id} className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Link to={`/campaigns/${c.id}`} className="font-display font-semibold text-base hover:text-[#D92332]">
                    {c.name}
                  </Link>
                  <div className="text-xs text-[#9297A1]">
                    {c.country} · {c.sector} · {c.frequency || 'manuel'} · {c.status}
                  </div>
                </div>
                <span className="font-mono text-sm font-bold text-[#D92332]">{c.avgScore || 0}/100</span>
              </div>

              <div className="flex items-center justify-between text-xs text-[#9297A1] pt-2 border-t border-[#30323A]">
                <span className="font-mono tabular-nums">
                  {c.resultsCount || 0} trouvés · {c.qualifiedCount || 0} qualifiés
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleRunCampaign(c)}
                    disabled={runningId === c.id}
                    className="px-2.5 py-1 bg-[#D92332] text-white rounded inline-flex items-center gap-1"
                  >
                    {runningId === c.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />}
                    <span>Lancer</span>
                  </button>
                  <button
                    onClick={() =>
                      updateCampaign(c.id, { status: c.status === 'active' ? 'en pause' : 'active' })
                    }
                    className="p-1.5 border border-[#30323A] rounded"
                    title="Pause / Activer"
                  >
                    <Pause className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() =>
                      user &&
                      createCampaign({
                        name: `${c.name} (Copie)`,
                        description: c.description || '',
                        country: c.country,
                        continent: c.continent || 'International',
                        sector: c.sector || '',
                        needType: c.needType || '',
                        sources: c.sources || ['gemini_search'],
                        language: c.language || 'fr',
                        frequency: c.frequency || 'manuel',
                        resultLimit: c.resultLimit || 15,
                        status: 'brouillon',
                        resultsCount: 0,
                        qualifiedCount: 0,
                        avgScore: 0,
                        createdBy: user.uid,
                      })
                    }
                    className="p-1.5 border border-[#30323A] rounded"
                    title="Dupliquer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => deleteCampaign(c.id)}
                    className="p-1.5 border border-[#30323A] rounded hover:text-[#D92332]"
                    title="Supprimer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
