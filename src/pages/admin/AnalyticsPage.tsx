import React, { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type {
  Campaign,
  EmailMessageRecord,
  Inquiry,
  Lead,
  WhatsappConversationRecord,
} from '../../shared/types';

export function AnalyticsPage({
  leads,
  inquiries,
  emails,
  whatsappLogs,
  campaigns,
  demoMode,
}: {
  leads: Lead[];
  inquiries: Inquiry[];
  emails: EmailMessageRecord[];
  whatsappLogs: WhatsappConversationRecord[];
  campaigns: Campaign[];
  demoMode: boolean;
}) {
  const scopedLeads = useMemo(
    () => leads.filter((l) => (demoMode ? l.isDemo === true : l.isDemo !== true)),
    [leads, demoMode]
  );

  const metrics = useMemo(() => {
    const total = scopedLeads.length;
    const qualified = scopedLeads.filter((l) => l.score >= 60).length;
    const contacted = scopedLeads.filter((l) =>
      ['Contacté', 'Réponse reçue', 'Discussion en cours', 'Devis envoyé', 'Négociation', 'Client gagné'].includes(
        l.status
      )
    ).length;
    const replies = scopedLeads.filter((l) =>
      ['Réponse reçue', 'Discussion en cours', 'Devis envoyé', 'Négociation', 'Client gagné'].includes(l.status)
    ).length;
    const quotes = scopedLeads.filter((l) => ['Devis envoyé', 'Négociation', 'Client gagné'].includes(l.status)).length;
    const won = scopedLeads.filter((l) => l.status === 'Client gagné').length;
    const wonValue = scopedLeads
      .filter((l) => l.status === 'Client gagné')
      .reduce((acc, l) => acc + (Number(l.estimatedValue) || 0), 0);

    return {
      total,
      qualified,
      inquiriesCount: inquiries.length,
      qualRate: total ? Math.round((qualified / total) * 100) : 0,
      replyRate: contacted ? Math.round((replies / contacted) * 100) : 0,
      conversionRate: total ? Math.round((won / total) * 100) : 0,
      quotes,
      won,
      wonValue,
      waLinksOpened: whatsappLogs.filter((w) => w.status === 'lien_ouvert').length,
      waApiSent: whatsappLogs.filter((w) => w.status === 'envoyé_api').length,
      waReplies: whatsappLogs.filter((w) => w.status === 'réponse_reçue').length,
      emailsSent: emails.filter((e) => e.status === 'envoyé' || e.status === 'répondu').length,
    };
  }, [scopedLeads, inquiries, whatsappLogs, emails]);

  const sectorData = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of scopedLeads) {
      const k = l.sector || 'Non précisé';
      map.set(k, (map.get(k) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name, count }));
  }, [scopedLeads]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Analytics &amp; Performance Commerciale</h1>
        <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
          Métriques calculées sur données réelles, distinguant ouverture de lien WhatsApp, envoi effectif et réponse.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: 'Prospects découverts', value: metrics.total },
          { label: 'Taux de qualification', value: `${metrics.qualRate}%` },
          { label: 'Taux de réponse', value: `${metrics.replyRate}%` },
          { label: 'Taux de conversion', value: `${metrics.conversionRate}%` },
          { label: 'Demandes entrantes', value: metrics.inquiriesCount },
          { label: 'Devis envoyés', value: metrics.quotes },
          { label: 'Contrats gagnés', value: metrics.won },
          { label: 'Valeur gagnée', value: `${metrics.wonValue.toLocaleString('fr-FR')} €` },
        ].map((item) => (
          <div key={item.label} className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-4">
            <div className="text-xs text-[#9297A1]">{item.label}</div>
            <div className="mt-1 font-mono tabular-nums text-2xl font-bold">{item.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-4">
          <h2 className="font-display text-sm font-semibold">Performance par secteur</h2>
          <div className="h-64">
            {sectorData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sectorData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#30323A" opacity={0.4} />
                  <XAxis dataKey="name" stroke="#9297A1" fontSize={10} />
                  <YAxis stroke="#9297A1" fontSize={11} allowDecimals={false} />
                  <Tooltip contentStyle={{ backgroundColor: '#191B20', borderColor: '#30323A', color: '#F5F5F5' }} />
                  <Bar dataKey="count" fill="#D92332" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-[#9297A1]">Aucune donnée</div>
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-4 text-xs">
          <h2 className="font-display text-sm font-semibold">Traçabilité des canaux &amp; Campagnes</h2>
          <div className="space-y-2">
            <div className="flex justify-between">
              <span className="text-[#9297A1]">Liens WhatsApp wa.me ouverts (non présumés envoyés)</span>
              <span className="font-mono font-bold">{metrics.waLinksOpened}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#9297A1]">Messages WhatsApp Cloud API envoyés</span>
              <span className="font-mono font-bold">{metrics.waApiSent}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#9297A1]">Réponses WhatsApp confirmées</span>
              <span className="font-mono font-bold">{metrics.waReplies}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#9297A1]">E-mails professionnels envoyés (Resend)</span>
              <span className="font-mono font-bold">{metrics.emailsSent}</span>
            </div>
          </div>

          <div className="border-t border-[#30323A] pt-4 space-y-2">
            <div className="font-semibold">Comparaison des campagnes ({campaigns.length})</div>
            {campaigns.slice(0, 5).map((c) => (
              <div key={c.id} className="flex justify-between text-[#9297A1]">
                <span className="truncate max-w-xs">{c.name}</span>
                <span className="font-mono">
                  {c.resultsCount || 0} leads · Moy {c.avgScore || 0}/100
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
