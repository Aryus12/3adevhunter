import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight, Database, Inbox, Search, Sparkles } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useThemeLang } from '../../contexts/ThemeLangContext';
import { formatFirestoreDate, seedIsolatedDemoRecords, toMillis } from '../../lib/firestoreRepo';
import type {
  Campaign,
  Company,
  EmailMessageRecord,
  Inquiry,
  Lead,
  WhatsappConversationRecord,
} from '../../shared/types';

interface DashboardProps {
  leads: Lead[];
  companies: Company[];
  inquiries: Inquiry[];
  emails: EmailMessageRecord[];
  whatsappLogs: WhatsappConversationRecord[];
  campaigns: Campaign[];
  demoMode: boolean;
}

export function DashboardPage({
  leads,
  companies,
  inquiries,
  emails,
  whatsappLogs,
  campaigns,
  demoMode,
}: DashboardProps) {
  const { user } = useAuth();
  const { t } = useThemeLang();
  const [period, setPeriod] = useState<'today' | '7d' | '30d' | '90d' | 'all'>('30d');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [seedingDemo, setSeedingDemo] = useState(false);

  const visibleLeads = useMemo(
    () => leads.filter((l) => (demoMode ? l.isDemo === true : l.isDemo !== true)),
    [leads, demoMode]
  );

  const visibleCompanies = useMemo(
    () => companies.filter((c) => (demoMode ? c.isDemo === true : c.isDemo !== true)),
    [companies, demoMode]
  );

  const cutoffMs = useMemo(() => {
    const now = Date.now();
    if (period === 'today') return now - 86_400_000;
    if (period === '7d') return now - 7 * 86_400_000;
    if (period === '30d') return now - 30 * 86_400_000;
    if (period === '90d') return now - 90 * 86_400_000;
    return 0;
  }, [period]);

  const filteredLeads = useMemo(() => {
    return visibleLeads.filter((l) => {
      const ms = toMillis(l.createdAt);
      if (customStart && ms < Date.parse(customStart)) return false;
      if (customEnd && ms > Date.parse(customEnd) + 86_400_000) return false;
      if (!customStart && !customEnd && cutoffMs > 0 && ms > 0 && ms < cutoffMs) return false;
      return true;
    });
  }, [visibleLeads, cutoffMs, customStart, customEnd]);

  const stats = useMemo(() => {
    const qualified = filteredLeads.filter((l) => l.score >= 60 || l.status === 'Qualifié').length;
    const priority = filteredLeads.filter((l) => l.score >= 80).length;
    const toContact = filteredLeads.filter((l) => l.status === 'À contacter').length;
    const quotesSent = filteredLeads.filter((l) => l.status === 'Devis envoyé').length;
    const negotiations = filteredLeads.filter((l) => l.status === 'Négociation').length;
    const won = filteredLeads.filter((l) => l.status === 'Client gagné').length;
    const replies =
      filteredLeads.filter((l) => ['Réponse reçue', 'Discussion en cours'].includes(l.status)).length +
      emails.filter((e) => e.status === 'répondu').length;
    const totalValue = filteredLeads.reduce((sum, l) => sum + (Number(l.estimatedValue) || 0), 0);
    const sentEmails = emails.filter((e) => e.status === 'envoyé' || e.status === 'répondu').length;

    return {
      companiesCount: visibleCompanies.length,
      totalLeads: filteredLeads.length,
      qualified,
      priority,
      toContact,
      inquiriesCount: inquiries.length,
      whatsappCount: whatsappLogs.length,
      sentEmails,
      replies,
      quotesSent,
      negotiations,
      won,
      totalValue,
    };
  }, [filteredLeads, visibleCompanies, inquiries, whatsappLogs, emails]);

  const leadsByDay = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of filteredLeads) {
      const ms = toMillis(l.createdAt);
      const day = ms ? new Date(ms).toISOString().slice(0, 10) : 'Aujourd’hui';
      map.set(day, (map.get(day) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-14)
      .map(([date, count]) => ({ date: date.slice(5), count }));
  }, [filteredLeads]);

  const byCountry = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of filteredLeads) {
      const key = l.country || 'Non spécifié';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 7)
      .map(([name, count]) => ({ name, count }));
  }, [filteredLeads]);

  const byStatus = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of filteredLeads) {
      map.set(l.status, (map.get(l.status) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [filteredLeads]);

  const bySource = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of filteredLeads) {
      const key = l.source || 'Direct';
      map.set(key, (map.get(key) || 0) + 1);
    }
    return Array.from(map.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [filteredLeads]);

  const recentActivity = useMemo(() => {
    const items: Array<{ id: string; kind: string; title: string; detail: string; ms: number; dateStr: string; link: string }> = [];
    for (const l of filteredLeads.slice(0, 8)) {
      items.push({
        id: `lead_${l.id}`,
        kind: l.score >= 80 ? 'Prospect prioritaire' : 'Nouveau prospect',
        title: l.companyName,
        detail: `${l.country} · Score ${l.score}/100 · ${l.status}`,
        ms: toMillis(l.createdAt),
        dateStr: formatFirestoreDate(l.createdAt),
        link: `/leads/${l.id}`,
      });
    }
    for (const inq of inquiries.slice(0, 5)) {
      items.push({
        id: `inq_${inq.id}`,
        kind: 'Demande entrante',
        title: `${inq.firstName} ${inq.lastName}${inq.company ? ` (${inq.company})` : ''}`,
        detail: `${inq.serviceType} · ${inq.country} · ${inq.status}`,
        ms: toMillis(inq.createdAt),
        dateStr: formatFirestoreDate(inq.createdAt),
        link: `/inquiries/${inq.id}`,
      });
    }
    return items.sort((a, b) => b.ms - a.ms).slice(0, 10);
  }, [filteredLeads, inquiries]);

  const handleLoadDemo = async () => {
    if (!user) return;
    setSeedingDemo(true);
    try {
      await seedIsolatedDemoRecords(user.uid);
    } finally {
      setSeedingDemo(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">
            {t('Tableau de bord commercial', 'Commercial Intelligence Dashboard')}
          </h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            {demoMode
              ? 'Affichage isolé de l’environnement DEMO (aucun mélange avec les prospects réels).'
              : 'Indicateurs calculés exclusivement à partir de vos données réelles Firestore.'}
          </p>
        </div>

        {/* Period Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-md">
            {(
              [
                ['today', 'Aujourd’hui'],
                ['7d', '7j'],
                ['30d', '30j'],
                ['90d', '90j'],
                ['all', 'Tout'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => {
                  setPeriod(k);
                  setCustomStart('');
                  setCustomEnd('');
                }}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  period === k && !customStart
                    ? 'bg-[#D92332] text-white'
                    : 'text-[#6B7280] dark:text-[#9297A1] hover:text-[#101114] dark:hover:text-[#F5F5F5]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <input
            type="date"
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="px-2 py-1.5 text-xs bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-md"
            aria-label="Date début"
          />
          <input
            type="date"
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="px-2 py-1.5 text-xs bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-md"
            aria-label="Date fin"
          />
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Entreprises', value: stats.companiesCount },
          { label: 'Total prospects', value: stats.totalLeads },
          { label: 'Qualifiés', value: stats.qualified },
          { label: 'Prioritaires (80+)', value: stats.priority, accent: true },
          { label: 'À contacter', value: stats.toContact },
          { label: 'Demandes entrantes', value: stats.inquiriesCount },
          { label: 'Logs WhatsApp', value: stats.whatsappCount },
          { label: 'E-mails envoyés', value: stats.sentEmails },
          { label: 'Réponses reçues', value: stats.replies },
          { label: 'Devis envoyés', value: stats.quotesSent },
          { label: 'Négociations', value: stats.negotiations },
          { label: 'Clients gagnés', value: stats.won },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-4"
          >
            <div className="text-xs text-[#6B7280] dark:text-[#9297A1] truncate">{kpi.label}</div>
            <div
              className={`mt-1.5 font-mono tabular-nums text-2xl font-bold ${
                kpi.accent ? 'text-[#D92332]' : 'text-[#101114] dark:text-[#F5F5F5]'
              }`}
            >
              {kpi.value}
            </div>
          </div>
        ))}
      </div>

      {/* Commercial Pipeline Value Strip */}
      <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs text-[#6B7280] dark:text-[#9297A1]">Valeur commerciale estimée du pipeline</div>
          <div className="font-mono tabular-nums text-xl font-bold mt-0.5">
            {stats.totalValue.toLocaleString('fr-FR')} €
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs text-[#6B7280] dark:text-[#9297A1]">
          <span>Campagnes actives : {campaigns.filter((c) => c.status === 'active').length}</span>
          <span aria-hidden="true">·</span>
          <span>
            Taux de qualification :{' '}
            {stats.totalLeads > 0 ? Math.round((stats.qualified / stats.totalLeads) * 100) : 0}%
          </span>
        </div>
      </div>

      {/* Empty State if zero leads */}
      {filteredLeads.length === 0 && inquiries.length === 0 ? (
        <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-10 text-center space-y-4">
          <div className="mx-auto w-11 h-11 rounded-lg bg-[#202228] border border-[#30323A] flex items-center justify-center text-[#D92332]">
            <Database className="w-5 h-5" />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h2 className="font-display text-lg font-semibold">
              {demoMode ? 'Environnement DEMO vide' : 'Aucune donnée commerciale enregistrée'}
            </h2>
            <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
              {demoMode
                ? 'Chargez les fiches de démonstration isolées (marquées DEMO) pour tester le pipeline sans affecter vos prospects réels.'
                : 'Lancez votre première prospection réelle avec Hunter Engine ou partagez votre formulaire Inbound pour recevoir des demandes clients.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/hunter"
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white text-sm font-medium rounded-md transition-colors"
            >
              <Search className="w-4 h-4" />
              <span>Lancer Hunter Engine</span>
            </Link>
            {demoMode && (
              <button
                onClick={handleLoadDemo}
                disabled={seedingDemo}
                className="inline-flex items-center gap-2 px-4 py-2 bg-[#202228] hover:bg-[#30323A] border border-[#30323A] text-[#F5F5F5] text-sm font-medium rounded-md transition-colors"
              >
                <Sparkles className="w-4 h-4 text-amber-400" />
                <span>{seedingDemo ? 'Création...' : 'Créer fiches DEMO isolées'}</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Charts Row */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold">Prospects découverts par jour</h2>
                <span className="text-xs font-mono text-[#9297A1]">14 derniers jours actifs</span>
              </div>
              <div className="h-64">
                {leadsByDay.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={leadsByDay}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#30323A" opacity={0.4} />
                      <XAxis dataKey="date" stroke="#9297A1" fontSize={11} />
                      <YAxis stroke="#9297A1" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#191B20', borderColor: '#30323A', color: '#F5F5F5' }}
                      />
                      <Area type="monotone" dataKey="count" stroke="#D92332" fill="#D92332" fillOpacity={0.2} />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-[#9297A1]">
                    Données insuffisantes sur cette période
                  </div>
                )}
              </div>
            </div>

            <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold">Prospects par pays</h2>
                <span className="text-xs font-mono text-[#9297A1]">Top marchés</span>
              </div>
              <div className="h-64">
                {byCountry.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byCountry}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#30323A" opacity={0.4} />
                      <XAxis dataKey="name" stroke="#9297A1" fontSize={11} />
                      <YAxis stroke="#9297A1" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{ backgroundColor: '#191B20', borderColor: '#30323A', color: '#F5F5F5' }}
                      />
                      <Bar dataKey="count" fill="#D92332" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-[#9297A1]">
                    Aucun pays enregistré
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Bottom Split: Pipeline Status + Sources + Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-4">
              <h2 className="font-display text-sm font-semibold">Répartition par statut &amp; Sources</h2>
              <div className="space-y-2.5">
                {byStatus.map((s) => (
                  <div key={s.name} className="flex items-center justify-between text-xs">
                    <span className="text-[#4B5563] dark:text-[#9297A1]">{s.name}</span>
                    <span className="font-mono tabular-nums font-semibold">{s.count}</span>
                  </div>
                ))}
              </div>
              <div className="border-t border-[#E2E4E9] dark:border-[#30323A] pt-4 space-y-2">
                <div className="text-xs font-medium text-[#6B7280] dark:text-[#9297A1]">Sources principales</div>
                {bySource.map(([src, cnt]) => (
                  <div key={src} className="flex items-center justify-between text-xs">
                    <span className="truncate">{src}</span>
                    <span className="font-mono tabular-nums">{cnt}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-2 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-sm font-semibold">Activité récente</h2>
                <Link to="/inquiries" className="text-xs text-[#D92332] hover:underline flex items-center gap-1">
                  <Inbox className="w-3.5 h-3.5" />
                  <span>Voir les demandes</span>
                </Link>
              </div>
              <div className="divide-y divide-[#E2E4E9] dark:divide-[#30323A]">
                {recentActivity.map((item) => (
                  <Link
                    key={item.id}
                    to={item.link}
                    className="py-3 flex items-center justify-between gap-4 hover:bg-[#F9FAFB] dark:hover:bg-[#202228] px-2 -mx-2 rounded transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-[#D92332] font-medium">{item.kind}</div>
                      <div className="text-sm font-medium truncate">{item.title}</div>
                      <div className="text-xs text-[#6B7280] dark:text-[#9297A1] truncate">{item.detail}</div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-xs font-mono text-[#9297A1]">
                      <span>{item.dateStr}</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
