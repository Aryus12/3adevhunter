import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Download,
  ExternalLink,
  Merge,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  createManualLead,
  deleteLead,
  formatFirestoreDate,
  updateLead,
} from '../../lib/firestoreRepo';
import {
  ALL_COUNTRIES,
  getScoreClassification,
  LEAD_STATUSES,
  SECTORS,
} from '../../shared/constants';
import type { Lead, LeadStatus, ServiceItem } from '../../shared/types';

interface LeadsPageProps {
  leads: Lead[];
  services: ServiceItem[];
  demoMode: boolean;
}

export function LeadsPage({ leads, services, demoMode }: LeadsPageProps) {
  const { user } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [minScore, setMinScore] = useState(0);
  const [showArchived, setShowArchived] = useState(false);
  const [sortBy, setSortBy] = useState<'score' | 'recent' | 'name'>('score');
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const [showAddModal, setShowAddModal] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [mergeFeedback, setMergeFeedback] = useState('');

  const [newForm, setNewForm] = useState({
    companyName: '',
    country: 'France',
    city: '',
    sector: SECTORS[0],
    website: '',
    email: '',
    phone: '',
    whatsapp: '',
    identifiedNeed: '',
    recommendedService: services[0]?.name || '',
    estimatedValue: 0,
    description: '',
  });

  const scopedLeads = useMemo(
    () => leads.filter((l) => (demoMode ? l.isDemo === true : l.isDemo !== true)),
    [leads, demoMode]
  );

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return scopedLeads
      .filter((l) => {
        if (!showArchived && l.archived) return false;
        if (statusFilter && l.status !== statusFilter) return false;
        if (countryFilter && l.country !== countryFilter) return false;
        if (l.score < minScore) return false;
        if (q) {
          const hay = `${l.companyName} ${l.country} ${l.city || ''} ${l.sector || ''} ${l.identifiedNeed || ''} ${l.email || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'score') return b.score - a.score;
        if (sortBy === 'name') return a.companyName.localeCompare(b.companyName, 'fr');
        return 0;
      });
  }, [scopedLeads, showArchived, statusFilter, countryFilter, minScore, searchTerm, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const duplicateGroups = useMemo(() => {
    const map = new Map<string, Lead[]>();
    for (const l of scopedLeads) {
      const k = `${l.companyName.toLowerCase().trim()}|${(l.country || '').toLowerCase().trim()}`;
      const list = map.get(k) || [];
      list.push(l);
      map.set(k, list);
    }
    return Array.from(map.values()).filter((g) => g.length > 1);
  }, [scopedLeads]);

  const handleMergeDuplicates = async () => {
    let merged = 0;
    for (const group of duplicateGroups) {
      const sorted = [...group].sort((a, b) => b.score - a.score);
      const primary = sorted[0];
      for (const dup of sorted.slice(1)) {
        await updateLead(primary.id, {
          email: primary.email || dup.email || '',
          phone: primary.phone || dup.phone || '',
          whatsapp: primary.whatsapp || dup.whatsapp || '',
          website: primary.website || dup.website || '',
          notes: [primary.notes, dup.notes].filter(Boolean).join('\n---\n'),
        });
        await deleteLead(dup.id);
        merged += 1;
      }
    }
    setMergeFeedback(`${merged} fiche(s) en doublon fusionnée(s).`);
  };

  const handleExportCsv = () => {
    const headers = [
      'ID',
      'Entreprise',
      'Pays',
      'Ville',
      'Secteur',
      'SiteWeb',
      'Email',
      'Telephone',
      'WhatsApp',
      'Besoin',
      'ServiceRecommande',
      'Score',
      'Statut',
      'Source',
      'URLSource',
    ];
    const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const rows = filtered.map((l) =>
      [
        l.id,
        l.companyName,
        l.country,
        l.city,
        l.sector,
        l.website,
        l.email,
        l.phone,
        l.whatsapp,
        l.identifiedNeed,
        l.recommendedService,
        l.score,
        l.status,
        l.source,
        l.originalUrl,
      ]
        .map(escapeCsv)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `3adev-prospects-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateManual = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    await createManualLead(
      {
        ...newForm,
        source: 'Ajout manuel',
        originalUrl: newForm.website,
        buyingIntentLevel: 'probable',
        score: 65,
        confidenceLevel: 80,
        sourceReliability: 90,
        status: 'À analyser',
        isDemo: demoMode,
        createdBy: user.uid,
      },
      user.uid
    );
    setShowAddModal(false);
    setNewForm({
      companyName: '',
      country: 'France',
      city: '',
      sector: SECTORS[0],
      website: '',
      email: '',
      phone: '',
      whatsapp: '',
      identifiedNeed: '',
      recommendedService: services[0]?.name || '',
      estimatedValue: 0,
      description: '',
    });
  };

  const uniqueCountries = Array.from(new Set(scopedLeads.map((l) => l.country).filter(Boolean))).sort();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">CRM &amp; Prospects</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            {filtered.length} prospect(s) affichés · {demoMode ? 'Mode DEMO isolé' : 'Base commerciale réelle'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {duplicateGroups.length > 0 && (
            <button
              onClick={handleMergeDuplicates}
              className="px-3 py-2 bg-amber-500/15 border border-amber-500/40 text-amber-300 text-xs font-medium rounded-md inline-flex items-center gap-1.5"
            >
              <Merge className="w-3.5 h-3.5" />
              <span>Fusionner {duplicateGroups.length} doublon(s)</span>
            </button>
          )}
          <button
            onClick={handleExportCsv}
            className="px-3 py-2 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] text-xs font-medium rounded-md inline-flex items-center gap-1.5 hover:border-[#D92332]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <Link
            to="/kanban"
            className="px-3 py-2 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] text-xs font-medium rounded-md hover:border-[#D92332]"
          >
            Vue Kanban
          </Link>
          <button
            onClick={() => setShowAddModal(true)}
            className="px-3.5 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Ajouter un prospect</span>
          </button>
        </div>
      </div>

      {mergeFeedback && (
        <div className="p-3 rounded-md bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300">
          {mergeFeedback}
        </div>
      )}

      {/* Filter Bar */}
      <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-[#9297A1] absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => {
              setSearchTerm(e.target.value);
              setPage(1);
            }}
            placeholder="Rechercher entreprise, besoin, ville..."
            className="w-full pl-9 pr-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-xs"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-xs"
        >
          <option value="">Tous les statuts</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>

        <select
          value={countryFilter}
          onChange={(e) => {
            setCountryFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-xs"
        >
          <option value="">Tous pays ({uniqueCountries.length})</option>
          {uniqueCountries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <select
          value={minScore}
          onChange={(e) => setMinScore(Number(e.target.value))}
          className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-xs"
        >
          <option value={0}>Score : Tous</option>
          <option value={80}>Prioritaires (80+)</option>
          <option value={60}>Intéressants (60+)</option>
          <option value={40}>À approfondir (40+)</option>
        </select>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'score' | 'recent' | 'name')}
            className="flex-1 px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-xs"
          >
            <option value="score">Tri : Score</option>
            <option value="recent">Tri : Récents</option>
            <option value="name">Tri : Nom A–Z</option>
          </select>
          <button
            type="button"
            onClick={() => setShowArchived(!showArchived)}
            className={`px-2.5 py-2 rounded-md border text-xs ${
              showArchived
                ? 'border-[#D92332] text-[#D92332]'
                : 'border-[#E2E4E9] dark:border-[#30323A] text-[#9297A1]'
            }`}
            title="Afficher archivés"
          >
            <Archive className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F9FAFB] dark:bg-[#202228] border-b border-[#E2E4E9] dark:border-[#30323A] text-[#6B7280] dark:text-[#9297A1]">
              <tr>
                <th className="py-3 px-4 font-medium">Entreprise</th>
                <th className="py-3 px-4 font-medium">Pays / Secteur</th>
                <th className="py-3 px-4 font-medium">Service recommandé</th>
                <th className="py-3 px-4 font-medium text-right">Score</th>
                <th className="py-3 px-4 font-medium">Statut</th>
                <th className="py-3 px-4 font-medium">Découvert le</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E4E9] dark:divide-[#30323A]">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-[#9297A1]">
                    Aucun prospect ne correspond à ces critères.
                  </td>
                </tr>
              ) : (
                paginated.map((lead) => {
                  const cls = getScoreClassification(lead.score);
                  return (
                    <tr key={lead.id} className="hover:bg-[#F9FAFB] dark:hover:bg-[#202228]/60">
                      <td className="py-3 px-4">
                        <Link
                          to={`/leads/${lead.id}`}
                          className="font-semibold text-sm text-[#101114] dark:text-[#F5F5F5] hover:text-[#D92332] block"
                        >
                          {lead.companyName}
                        </Link>
                        <div className="text-[11px] text-[#9297A1] truncate max-w-xs">
                          {lead.email || lead.whatsapp || lead.source}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div>{lead.country}</div>
                        <div className="text-[11px] text-[#9297A1]">{lead.sector || '—'}</div>
                      </td>
                      <td className="py-3 px-4 max-w-[200px] truncate">{lead.recommendedService || '—'}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <div className={lead.score >= 80 ? 'text-[#D92332] font-bold' : 'font-semibold'}>
                          {lead.score}/100
                        </div>
                        <div className="text-[10px] text-[#9297A1]">{cls.label}</div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={lead.status}
                          onChange={(e) => updateLead(lead.id, { status: e.target.value as LeadStatus })}
                          className="px-2 py-1 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded text-xs"
                        >
                          {LEAD_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#9297A1]">
                        {formatFirestoreDate(lead.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap space-x-2">
                        <Link
                          to={`/leads/${lead.id}`}
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#202228] text-white rounded hover:bg-[#30323A]"
                        >
                          <span>Fiche</span>
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                        <button
                          onClick={() => updateLead(lead.id, { archived: !lead.archived })}
                          className="p-1 text-[#9297A1] hover:text-amber-400"
                          title="Archiver"
                        >
                          <Archive className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(lead.id)}
                          className="p-1 text-[#9297A1] hover:text-[#D92332]"
                          title="Supprimer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-4 py-3 border-t border-[#E2E4E9] dark:border-[#30323A] flex items-center justify-between text-xs">
            <span className="text-[#9297A1]">
              Page {page} / {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1 border border-[#30323A] rounded disabled:opacity-40"
              >
                Précédent
              </button>
              <button
                disabled={page === totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1 border border-[#30323A] rounded disabled:opacity-40"
              >
                Suivant
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {confirmDeleteId && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-[#191B20] border border-[#30323A] rounded-lg max-w-sm w-full p-6 space-y-4">
            <h3 className="font-display text-base font-semibold text-white">Confirmer la suppression</h3>
            <p className="text-xs text-[#9297A1]">
              Cette action supprimera définitivement cette fiche prospect de Firestore.
            </p>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setConfirmDeleteId(null)}
                className="px-3 py-1.5 text-xs border border-[#30323A] rounded text-[#F5F5F5]"
              >
                Annuler
              </button>
              <button
                onClick={async () => {
                  await deleteLead(confirmDeleteId);
                  setConfirmDeleteId(null);
                }}
                className="px-3 py-1.5 text-xs bg-[#D92332] text-white rounded"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Manual Prospect Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleCreateManual}
            className="bg-[#191B20] border border-[#30323A] rounded-lg max-w-xl w-full p-6 space-y-4 my-8 text-[#F5F5F5]"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Nouveau prospect manuel</h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-[#9297A1]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#9297A1] mb-1">Entreprise *</label>
                <input
                  required
                  value={newForm.companyName}
                  onChange={(e) => setNewForm({ ...newForm, companyName: e.target.value })}
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                />
              </div>
              <div>
                <label className="block text-[#9297A1] mb-1">Pays *</label>
                <select
                  value={newForm.country}
                  onChange={(e) => setNewForm({ ...newForm, country: e.target.value })}
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                >
                  {ALL_COUNTRIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#9297A1] mb-1">Ville</label>
                <input
                  value={newForm.city}
                  onChange={(e) => setNewForm({ ...newForm, city: e.target.value })}
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                />
              </div>
              <div>
                <label className="block text-[#9297A1] mb-1">Secteur</label>
                <select
                  value={newForm.sector}
                  onChange={(e) => setNewForm({ ...newForm, sector: e.target.value })}
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                >
                  {SECTORS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#9297A1] mb-1">Site web</label>
                <input
                  type="url"
                  value={newForm.website}
                  onChange={(e) => setNewForm({ ...newForm, website: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                />
              </div>
              <div>
                <label className="block text-[#9297A1] mb-1">E-mail pro</label>
                <input
                  type="email"
                  value={newForm.email}
                  onChange={(e) => setNewForm({ ...newForm, email: e.target.value })}
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                />
              </div>
              <div>
                <label className="block text-[#9297A1] mb-1">WhatsApp</label>
                <input
                  value={newForm.whatsapp}
                  onChange={(e) => setNewForm({ ...newForm, whatsapp: e.target.value })}
                  placeholder="+229..."
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                />
              </div>
              <div>
                <label className="block text-[#9297A1] mb-1">Service 3ADev recommandé</label>
                <select
                  value={newForm.recommendedService}
                  onChange={(e) => setNewForm({ ...newForm, recommendedService: e.target.value })}
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.name}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="text-xs">
              <label className="block text-[#9297A1] mb-1">Besoin identifié</label>
              <input
                value={newForm.identifiedNeed}
                onChange={(e) => setNewForm({ ...newForm, identifiedNeed: e.target.value })}
                className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
              />
            </div>

            <div className="text-xs">
              <label className="block text-[#9297A1] mb-1">Description / Contexte</label>
              <textarea
                rows={3}
                value={newForm.description}
                onChange={(e) => setNewForm({ ...newForm, description: e.target.value })}
                className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 text-xs border border-[#30323A] rounded"
              >
                Annuler
              </button>
              <button type="submit" className="px-4 py-2 text-xs bg-[#D92332] text-white rounded font-medium">
                Créer le prospect
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
