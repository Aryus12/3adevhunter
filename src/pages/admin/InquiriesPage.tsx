import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, MessageCircle, Sparkles, UserPlus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/apiClient';
import {
  createManualLead,
  createNotification,
  formatFirestoreDate,
  updateInquiry,
} from '../../lib/firestoreRepo';
import { buildWaMeUrl, INQUIRY_STATUSES, normalizePhoneToWhatsApp } from '../../shared/constants';
import type { Inquiry, InquiryStatus, PlatformSettings, ServiceItem } from '../../shared/types';

export function InquiriesPage({
  inquiries,
  services,
  settings,
}: {
  inquiries: Inquiry[];
  services: ServiceItem[];
  settings: PlatformSettings;
}) {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [statusFilter, setStatusFilter] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [feedback, setFeedback] = useState('');

  const selected = id ? inquiries.find((i) => i.id === id) : null;
  const activeServices = services.filter((s) => s.active).map((s) => s.name);

  if (id && selected) {
    const handleAnalyzeInquiry = async () => {
      setAiBusy(true);
      setFeedback('');
      try {
        const res = await apiRequest<{ aiSummary: string; aiProposal: string; recommendedService: string }>(
          '/api/ai/analyze-inquiry',
          {
            method: 'POST',
            body: JSON.stringify({ inquiry: selected, activeServices }),
          }
        );
        await updateInquiry(selected.id, {
          aiSummary: res.aiSummary,
          aiProposal: res.aiProposal,
          status: 'En analyse',
        });
        setFeedback('Synthèse et proposition commerciale générées par Hunter AI.');
      } catch (err) {
        setFeedback(err instanceof Error ? err.message : 'Erreur analyse');
      } finally {
        setAiBusy(false);
      }
    };

    const handleConvertToLead = async () => {
      if (!user) return;
      const leadId = await createManualLead(
        {
          companyName: selected.company || `${selected.firstName} ${selected.lastName}`,
          country: selected.country,
          city: selected.city || '',
          sector: selected.sector || '',
          email: selected.email,
          phone: selected.phone || '',
          whatsapp: selected.whatsapp || '',
          source: `Inbound (${selected.referenceCode})`,
          originalUrl: '/public/request-project',
          description: selected.description,
          identifiedNeed: selected.aiSummary || selected.description.slice(0, 500),
          recommendedService: selected.serviceType,
          buyingIntentLevel: 'confirmé',
          score: 90,
          confidenceLevel: 95,
          sourceReliability: 100,
          status: 'Qualifié',
          isDemo: false,
          createdBy: user.uid,
        },
        user.uid
      );
      await updateInquiry(selected.id, { convertedLeadId: leadId, status: 'Besoin clarifié' });
      await createNotification({
        type: 'new_opportunity',
        title: `Demande convertie en prospect`,
        message: `${selected.company || selected.firstName} (${selected.referenceCode})`,
        relatedId: leadId,
      });
      setFeedback('Demande convertie en fiche prospect CRM.');
    };

    const waNorm = normalizePhoneToWhatsApp(
      selected.whatsapp || selected.phone || '',
      settings.whatsappCountryCode || '+229'
    );
    const waUrl = waNorm.valid
      ? buildWaMeUrl(
          waNorm.e164Digits,
          `Bonjour ${selected.firstName}, nous avons bien reçu votre demande (${selected.referenceCode}) chez 3ADev Innovation concernant : ${selected.serviceType}.`
        )
      : '';

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <Link to="/inquiries" className="text-xs text-[#9297A1] hover:text-[#F5F5F5] inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Retour aux demandes entrantes</span>
            </Link>
            <h1 className="font-display text-2xl font-bold mt-1">
              {selected.referenceCode} — {selected.firstName} {selected.lastName}
            </h1>
            <div className="text-xs text-[#9297A1]">
              {selected.company || 'Particulier'} · {selected.country} · {selected.serviceType}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleAnalyzeInquiry}
              disabled={aiBusy}
              className="px-3.5 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
            >
              {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              <span>Analyser &amp; Proposer (IA)</span>
            </button>
            {!selected.convertedLeadId ? (
              <button
                onClick={handleConvertToLead}
                className="px-3.5 py-2 bg-[#202228] border border-[#30323A] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Convertir en prospect CRM</span>
              </button>
            ) : (
              <Link
                to={`/leads/${selected.convertedLeadId}`}
                className="px-3.5 py-2 bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-medium rounded-md"
              >
                Voir la fiche prospect →
              </Link>
            )}
            {waUrl && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 bg-emerald-600 text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>WhatsApp</span>
              </a>
            )}
          </div>
        </div>

        {feedback && (
          <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300">
            {feedback}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3">
              <h2 className="font-display text-sm font-semibold">Description du problème client</h2>
              <p className="text-sm whitespace-pre-wrap text-[#4B5563] dark:text-[#9297A1]">{selected.description}</p>
            </div>

            {selected.aiSummary && (
              <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3">
                <h2 className="font-display text-sm font-semibold">Synthèse &amp; Proposition IA</h2>
                <div className="text-xs text-[#9297A1] whitespace-pre-wrap">{selected.aiSummary}</div>
                <div className="border-t border-[#30323A] pt-3 text-xs whitespace-pre-wrap">{selected.aiProposal}</div>
              </div>
            )}
          </div>

          <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3 text-xs">
            <h2 className="font-display text-sm font-semibold">Coordonnées &amp; Statut</h2>
            <div>
              <span className="text-[#9297A1]">E-mail : </span>
              <span className="font-mono">{selected.email}</span>
            </div>
            <div>
              <span className="text-[#9297A1]">Téléphone : </span>
              <span className="font-mono">{selected.phone || '—'}</span>
            </div>
            <div>
              <span className="text-[#9297A1]">WhatsApp : </span>
              <span className="font-mono">{selected.whatsapp || '—'}</span>
            </div>
            <div>
              <span className="text-[#9297A1]">Budget : </span>
              <span>{selected.estimatedBudget || 'Non précisé'}</span>
            </div>
            <div>
              <span className="text-[#9297A1]">Délai : </span>
              <span>{selected.desiredTimeline || '—'}</span>
            </div>
            <div className="pt-2">
              <label className="block text-[#9297A1] mb-1">Statut de la demande</label>
              <select
                value={selected.status}
                onChange={(e) => updateInquiry(selected.id, { status: e.target.value as InquiryStatus })}
                className="w-full px-2.5 py-1.5 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
              >
                {INQUIRY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const filtered = statusFilter ? inquiries.filter((i) => i.status === statusFilter) : inquiries;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Demandes entrantes (Inbound)</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            Demandes confidentielles reçues depuis le portail client public.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-[#191B20] border border-[#30323A] rounded-md text-xs"
        >
          <option value="">Tous les statuts ({inquiries.length})</option>
          {INQUIRY_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F9FAFB] dark:bg-[#202228] border-b border-[#30323A] text-[#9297A1]">
              <tr>
                <th className="py-3 px-4 font-medium">Réf</th>
                <th className="py-3 px-4 font-medium">Demandeur / Entreprise</th>
                <th className="py-3 px-4 font-medium">Pays</th>
                <th className="py-3 px-4 font-medium">Projet</th>
                <th className="py-3 px-4 font-medium">Budget</th>
                <th className="py-3 px-4 font-medium">Statut</th>
                <th className="py-3 px-4 font-medium">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#30323A]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#9297A1]">
                    Aucune demande entrante pour le moment.
                  </td>
                </tr>
              ) : (
                filtered.map((inq) => (
                  <tr key={inq.id} className="hover:bg-[#202228]/50">
                    <td className="py-3 px-4 font-mono">
                      <Link to={`/inquiries/${inq.id}`} className="text-[#D92332] hover:underline">
                        {inq.referenceCode}
                      </Link>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium">
                        {inq.firstName} {inq.lastName}
                      </div>
                      <div className="text-[#9297A1]">{inq.company || inq.email}</div>
                    </td>
                    <td className="py-3 px-4">{inq.country}</td>
                    <td className="py-3 px-4">{inq.serviceType}</td>
                    <td className="py-3 px-4">{inq.estimatedBudget || '—'}</td>
                    <td className="py-3 px-4">{inq.status}</td>
                    <td className="py-3 px-4 font-mono text-[#9297A1]">{formatFirestoreDate(inq.createdAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
