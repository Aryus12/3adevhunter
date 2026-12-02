import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarClock,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Mail,
  MessageCircle,
  Send,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/apiClient';
import {
  addInteraction,
  createFollowUp,
  createNotification,
  formatFirestoreDate,
  saveEmailMessage,
  saveLeadAnalysis,
  saveWebsiteAudit,
  saveWhatsappConversation,
  updateLead,
  updateWhatsappStatus,
} from '../../lib/firestoreRepo';
import {
  buildWaMeUrl,
  EMAIL_TEMPLATES,
  getScoreClassification,
  LEAD_STATUSES,
  normalizePhoneToWhatsApp,
} from '../../shared/constants';
import type {
  EmailMessageRecord,
  FollowUpRecord,
  Interaction,
  Lead,
  LeadAnalysis,
  LeadStatus,
  PlatformSettings,
  ServiceItem,
  WebsiteAuditRecord,
  WhatsappConversationRecord,
} from '../../shared/types';

interface LeadDetailProps {
  leads: Lead[];
  analyses: LeadAnalysis[];
  audits: WebsiteAuditRecord[];
  interactions: Interaction[];
  emails: EmailMessageRecord[];
  whatsappLogs: WhatsappConversationRecord[];
  followUps: FollowUpRecord[];
  services: ServiceItem[];
  settings: PlatformSettings;
}

export function LeadDetailPage({
  leads,
  analyses,
  audits,
  interactions,
  emails,
  whatsappLogs,
  followUps,
  services,
  settings,
}: LeadDetailProps) {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const lead = leads.find((l) => l.id === id);

  const leadAnalyses = useMemo(() => analyses.filter((a) => a.leadId === id), [analyses, id]);
  const latestAnalysis = leadAnalyses[0];
  const leadAudits = useMemo(() => audits.filter((a) => a.leadId === id), [audits, id]);
  const latestAudit = leadAudits[0];
  const leadInteractions = useMemo(() => interactions.filter((i) => i.leadId === id), [interactions, id]);
  const leadEmails = useMemo(() => emails.filter((e) => e.leadId === id), [emails, id]);
  const leadWhatsapp = useMemo(() => whatsappLogs.filter((w) => w.leadId === id), [whatsappLogs, id]);
  const leadFollowUps = useMemo(() => followUps.filter((f) => f.leadId === id), [followUps, id]);

  const [aiBusy, setAiBusy] = useState(false);
  const [auditBusy, setAuditBusy] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [followUpChannel, setFollowUpChannel] = useState<'email' | 'whatsapp' | 'phone' | 'meeting'>('email');
  const [followUpNote, setFollowUpNote] = useState('');

  // Email Composer State
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [emailTo, setEmailTo] = useState('');
  const [emailTemplate, setEmailTemplate] = useState(EMAIL_TEMPLATES[0].id);
  const [emailSubject, setEmailSubject] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailStatusMsg, setEmailStatusMsg] = useState('');

  // WhatsApp Composer State
  const [showWaModal, setShowWaModal] = useState(false);
  const [waPhone, setWaPhone] = useState('');
  const [waMessage, setWaMessage] = useState('');
  const [activeWaLogId, setActiveWaLogId] = useState('');
  const [waStatusMsg, setWaStatusMsg] = useState('');

  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (lead) {
      setNoteText(lead.notes || '');
      setEmailTo(lead.email || '');
      setWaPhone(lead.whatsapp || lead.phone || '');
    }
  }, [lead]);

  if (!lead) {
    return (
      <div className="p-8 bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg space-y-3">
        <div className="text-sm">Fiche prospect introuvable.</div>
        <Link to="/leads" className="text-xs text-[#D92332] hover:underline inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Retour au CRM</span>
        </Link>
      </div>
    );
  }

  const activeServices = services.filter((s) => s.active).map((s) => s.name);
  const scoreClass = getScoreClassification(lead.score);

  const handleRunWebsiteAudit = async () => {
    if (!lead.website) {
      setErrorMsg('Aucun site web renseigné sur cette fiche pour lancer le diagnostic.');
      return;
    }
    setAuditBusy(true);
    setErrorMsg('');
    try {
      const audit = await apiRequest<Omit<WebsiteAuditRecord, 'id' | 'leadId' | 'createdAt'>>(
        '/api/audit/website',
        {
          method: 'POST',
          body: JSON.stringify({ url: lead.website }),
        }
      );
      await saveWebsiteAudit(lead.id, audit);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur audit site web');
    } finally {
      setAuditBusy(false);
    }
  };

  const handleAnalyzeWithGemini = async () => {
    if (!user) return;
    setAiBusy(true);
    setErrorMsg('');
    try {
      const analysis = await apiRequest<Omit<LeadAnalysis, 'id' | 'leadId' | 'createdAt'>>(
        '/api/ai/analyze-lead',
        {
          method: 'POST',
          body: JSON.stringify({
            lead,
            websiteAudit: latestAudit || null,
            activeServices,
            language: 'fr',
          }),
        }
      );
      await saveLeadAnalysis(lead.id, analysis);
      await addInteraction({
        leadId: lead.id,
        channel: 'ai',
        direction: 'internal',
        summary: `Analyse Hunter AI terminée — Score ${analysis.totalScore}/100 · Service : ${analysis.recommendedService}`,
        createdBy: user.uid,
      });
      await createNotification({
        type: 'ai_complete',
        title: `Analyse IA terminée : ${lead.companyName}`,
        message: `Score ${analysis.totalScore}/100 · ${analysis.recommendedService}`,
        relatedId: lead.id,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erreur analyse Hunter AI');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSaveNotes = async () => {
    if (!user) return;
    await updateLead(lead.id, { notes: noteText });
    await addInteraction({
      leadId: lead.id,
      channel: 'note',
      direction: 'internal',
      summary: 'Notes commerciales mises à jour.',
      createdBy: user.uid,
    });
  };

  const handleAddFollowUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !followUpDate) return;
    await createFollowUp({
      leadId: lead.id,
      companyName: lead.companyName,
      dueDate: followUpDate,
      channel: followUpChannel,
      note: followUpNote,
      completed: false,
      createdBy: user.uid,
    });
    await updateLead(lead.id, { nextFollowUp: followUpDate });
    setFollowUpDate('');
    setFollowUpNote('');
  };

  const handleGenerateEmailDraft = async () => {
    setEmailBusy(true);
    setEmailStatusMsg('');
    try {
      const draft = await apiRequest<{ subject: string; body: string }>('/api/ai/draft-message', {
        method: 'POST',
        body: JSON.stringify({
          lead,
          channel: 'email',
          templateType: EMAIL_TEMPLATES.find((t) => t.id === emailTemplate)?.label || emailTemplate,
          language: 'fr',
          senderName: settings.companyName,
        }),
      });
      setEmailSubject(draft.subject);
      setEmailBody(draft.body);
    } catch (err) {
      setEmailStatusMsg(err instanceof Error ? err.message : 'Erreur génération brouillon');
    } finally {
      setEmailBusy(false);
    }
  };

  const handleSendEmail = async () => {
    if (!user || !emailTo || !emailSubject || !emailBody) return;
    setEmailBusy(true);
    setEmailStatusMsg('');
    try {
      const res = await fetch('/api/email/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await user.getIdToken()}`,
        },
        body: JSON.stringify({
          to: emailTo,
          subject: emailSubject,
          body: emailBody,
          replyTo: settings.contactEmail,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; provider?: string; messageId?: string; error?: string };

      await saveEmailMessage({
        leadId: lead.id,
        toEmail: emailTo,
        fromEmail: settings.contactEmail,
        subject: emailSubject,
        body: emailBody,
        templateType: emailTemplate,
        provider: data.provider || 'Resend',
        providerMessageId: data.messageId || '',
        status: data.ok ? 'envoyé' : 'brouillon',
        errorMessage: data.ok ? '' : data.error || '',
        createdBy: user.uid,
      });

      if (data.ok) {
        await addInteraction({
          leadId: lead.id,
          channel: 'email',
          direction: 'outbound',
          summary: `E-mail envoyé à ${emailTo} : ${emailSubject}`,
          createdBy: user.uid,
        });
        await updateLead(lead.id, { status: 'Contacté' });
        setEmailStatusMsg(`E-mail envoyé via ${data.provider} (ID: ${data.messageId || 'OK'}).`);
      } else {
        setEmailStatusMsg(
          `${data.error || 'Fournisseur non configuré.'} Brouillon enregistré dans l’historique.`
        );
      }
    } finally {
      setEmailBusy(false);
    }
  };

  const handlePrepareWhatsapp = async () => {
    if (!user) return;
    setWaStatusMsg('');
    const initialMsg =
      latestAnalysis?.personalizedWhatsappDraft ||
      `Bonjour ${lead.companyName}, ici ${settings.companyName}. Nous accompagnons des organisations sur des projets de ${lead.recommendedService || 'solutions numériques'}. Seriez-vous disponible pour un bref échange ?`;
    setWaMessage(initialMsg);
    setShowWaModal(true);
  };

  const handleOpenWaMe = async () => {
    if (!user) return;
    const norm = normalizePhoneToWhatsApp(waPhone, settings.whatsappCountryCode || '+229');
    if (!norm.valid) {
      setWaStatusMsg(norm.error || 'Numéro invalide');
      return;
    }
    const url = buildWaMeUrl(norm.e164Digits, waMessage);
    const convId = await saveWhatsappConversation({
      leadId: lead.id,
      phoneNumber: waPhone,
      normalizedE164: norm.formattedDisplay,
      messageText: waMessage,
      waMeUrl: url,
      mode: 'wa_me',
      status: 'lien_ouvert',
      openedAt: new Date().toISOString(),
      createdBy: user.uid,
    });
    setActiveWaLogId(convId);
    await addInteraction({
      leadId: lead.id,
      channel: 'whatsapp',
      direction: 'outbound',
      summary: `Lien WhatsApp préparé et ouvert pour ${norm.formattedDisplay} (en attente de confirmation d’envoi).`,
      createdBy: user.uid,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
    setWaStatusMsg('Lien wa.me ouvert. Confirmez ci-dessous si vous avez effectivement envoyé le message.');
  };

  const handleExportLeadJson = () => {
    const blob = new Blob([JSON.stringify({ lead, latestAnalysis, latestAudit }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prospect-${lead.companyName.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link to="/leads" className="text-xs text-[#9297A1] hover:text-[#F5F5F5] inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour aux prospects</span>
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-display text-2xl font-bold tracking-tight">{lead.companyName}</h1>
            <span className="font-mono text-sm font-bold text-[#D92332]">{lead.score}/100</span>
            <span className="text-xs text-[#9297A1]">{scoreClass.label}</span>
          </div>
          <div className="text-xs text-[#9297A1]">
            {lead.country} {lead.city ? `· ${lead.city}` : ''} · {lead.sector || 'Secteur non précisé'} · Source :{' '}
            {lead.source || '—'}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleAnalyzeWithGemini}
            disabled={aiBusy}
            className="px-3.5 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white text-xs font-medium rounded-md inline-flex items-center gap-1.5"
          >
            {aiBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
            <span>Analyser avec Hunter AI</span>
          </button>
          <button
            onClick={() => {
              if (latestAnalysis?.personalizedEmailDraft && !emailBody) {
                setEmailSubject(`Collaboration numérique — ${lead.companyName}`);
                setEmailBody(latestAnalysis.personalizedEmailDraft);
              }
              setShowEmailModal(true);
            }}
            className="px-3.5 py-2 bg-[#202228] hover:bg-[#30323A] border border-[#30323A] text-[#F5F5F5] text-xs font-medium rounded-md inline-flex items-center gap-1.5"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Générer un e-mail</span>
          </button>
          <button
            onClick={handlePrepareWhatsapp}
            className="px-3.5 py-2 bg-[#202228] hover:bg-[#30323A] border border-[#30323A] text-[#F5F5F5] text-xs font-medium rounded-md inline-flex items-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
            <span>Préparer WhatsApp</span>
          </button>
          {lead.website && (
            <a
              href={lead.website}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] text-xs rounded-md inline-flex items-center gap-1"
            >
              <span>Site</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          {lead.originalUrl && (
            <a
              href={lead.originalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-2 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] text-xs rounded-md inline-flex items-center gap-1"
            >
              <span>Source</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
          <button
            onClick={handleExportLeadJson}
            className="px-3 py-2 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] text-xs rounded-md inline-flex items-center gap-1"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exporter</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-md bg-[#D92332]/10 border border-[#D92332]/40 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left & Center 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* A & B: Informations générales & Présentation */}
          <section className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold">A &amp; B. Présentation de l’entreprise</h2>
            <p className="text-sm text-[#4B5563] dark:text-[#9297A1]">
              {lead.description || 'Aucune description enregistrée.'}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-[#E2E4E9] dark:border-[#30323A] text-xs">
              <div>
                <div className="text-[#9297A1]">Intention</div>
                <div className="font-medium capitalize">{lead.buyingIntentLevel || 'potentiel'}</div>
              </div>
              <div>
                <div className="text-[#9297A1]">Service cible</div>
                <div className="font-medium">{lead.recommendedService || '—'}</div>
              </div>
              <div>
                <div className="text-[#9297A1]">Date découverte</div>
                <div className="font-mono">{formatFirestoreDate(lead.createdAt)}</div>
              </div>
              <div>
                <div className="text-[#9297A1]">Statut CRM</div>
                <select
                  value={lead.status}
                  onChange={(e) => updateLead(lead.id, { status: e.target.value as LeadStatus })}
                  className="mt-0.5 px-2 py-1 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded text-xs w-full"
                >
                  {LEAD_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          {/* C: Présence numérique (Audit non intrusif) */}
          <section className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold">C. Diagnostic numérique non intrusif</h2>
              <button
                onClick={handleRunWebsiteAudit}
                disabled={auditBusy || !lead.website}
                className="px-3 py-1.5 bg-[#202228] hover:bg-[#30323A] border border-[#30323A] text-white text-xs rounded-md disabled:opacity-40 inline-flex items-center gap-1.5"
              >
                {auditBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Globe className="w-3.5 h-3.5" />}
                <span>Auditer le site web</span>
              </button>
            </div>
            {latestAudit ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div>
                  <div className="text-[#9297A1]">Disponibilité</div>
                  <div className={latestAudit.reachable ? 'text-emerald-400 font-medium' : 'text-red-400'}>
                    {latestAudit.reachable ? `En ligne (${latestAudit.httpStatus})` : 'Inaccessible'}
                  </div>
                </div>
                <div>
                  <div className="text-[#9297A1]">HTTPS</div>
                  <div>{latestAudit.https ? 'Actif' : 'Absent'}</div>
                </div>
                <div>
                  <div className="text-[#9297A1]">Temps réponse</div>
                  <div className="font-mono tabular-nums">{latestAudit.responseTimeMs ?? 0} ms</div>
                </div>
                <div>
                  <div className="text-[#9297A1]">Mobile viewport</div>
                  <div>{latestAudit.hasViewportMeta ? 'Détecté' : 'Non détecté'}</div>
                </div>
                <div>
                  <div className="text-[#9297A1]">Formulaire</div>
                  <div>{latestAudit.hasContactForm ? 'Présent' : 'Absent'}</div>
                </div>
                <div>
                  <div className="text-[#9297A1]">E-commerce</div>
                  <div>{latestAudit.hasEcommerceSignals ? 'Détecté' : 'Aucun signal'}</div>
                </div>
                <div>
                  <div className="text-[#9297A1]">Réservation</div>
                  <div>{latestAudit.hasBookingSignals ? 'Détecté' : 'Aucun signal'}</div>
                </div>
                <div>
                  <div className="text-[#9297A1]">Meta SEO</div>
                  <div>{latestAudit.hasMetaDescription ? 'Présente' : 'Absente'}</div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#9297A1]">
                {lead.website
                  ? 'Cliquez sur "Auditer le site web" pour inspecter HTTPS, métadonnées, compatibilité mobile et signaux fonctionnels.'
                  : 'Aucun site web identifié sur ce prospect (opportunité potentielle de création de site).'}
              </p>
            )}
          </section>

          {/* D & E: Opportunité & Analyse Hunter AI */}
          <section className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-4">
            <h2 className="font-display text-sm font-semibold">D &amp; E. Opportunité détectée &amp; Analyse Hunter AI</h2>
            {latestAnalysis ? (
              <div className="space-y-4 text-xs">
                <p className="text-sm text-[#101114] dark:text-[#F5F5F5]">{latestAnalysis.summary}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="p-3 rounded bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] space-y-1">
                    <div className="font-semibold text-[#D92332]">Besoin explicite</div>
                    <p className="text-[#9297A1]">{latestAnalysis.explicitNeed || 'Non confirmé'}</p>
                  </div>
                  <div className="p-3 rounded bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] space-y-1">
                    <div className="font-semibold">Besoin probable</div>
                    <p className="text-[#9297A1]">{latestAnalysis.probableNeed || '—'}</p>
                  </div>
                </div>
                <div>
                  <div className="font-semibold mb-1">Argumentaire commercial &amp; Proposition de valeur</div>
                  <p className="text-[#9297A1]">{latestAnalysis.salesArgument}</p>
                  <p className="text-[#9297A1] mt-1">{latestAnalysis.valueProposition}</p>
                </div>
                {latestAnalysis.evidence && latestAnalysis.evidence.length > 0 && (
                  <div>
                    <div className="font-semibold mb-1">Preuves utilisées par l’IA</div>
                    <ul className="list-disc pl-4 space-y-1 text-[#9297A1]">
                      {latestAnalysis.evidence.map((ev, i) => (
                        <li key={i}>{ev}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <div className="text-[#9297A1]">
                  Canal recommandé : <strong className="text-[#F5F5F5]">{latestAnalysis.recommendedChannel}</strong> ·
                  Prochaine action : <strong className="text-[#F5F5F5]">{latestAnalysis.nextAction}</strong>
                </div>
              </div>
            ) : (
              <div className="text-xs text-[#9297A1]">
                Besoin identifié : {lead.identifiedNeed || 'À analyser'}. Lancez "Analyser avec Hunter AI" pour
                générer l’argumentaire commercial, les preuves et les messages personnalisés.
              </div>
            )}
          </section>

          {/* I: Historique des communications */}
          <section className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold">I. Historique des communications &amp; interactions</h2>
            {leadInteractions.length === 0 && leadEmails.length === 0 && leadWhatsapp.length === 0 ? (
              <p className="text-xs text-[#9297A1]">Aucune interaction enregistrée pour ce prospect.</p>
            ) : (
              <div className="space-y-2.5 text-xs">
                {leadEmails.map((em) => (
                  <div key={em.id} className="p-3 rounded bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A]">
                    <div className="flex justify-between font-medium">
                      <span>E-mail ({em.status}) : {em.subject}</span>
                      <span className="font-mono text-[#9297A1]">{formatFirestoreDate(em.createdAt)}</span>
                    </div>
                    {em.errorMessage && <div className="text-amber-400 mt-1">{em.errorMessage}</div>}
                  </div>
                ))}
                {leadWhatsapp.map((wa) => (
                  <div key={wa.id} className="p-3 rounded bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A]">
                    <div className="flex justify-between font-medium">
                      <span>WhatsApp ({wa.status}) : {wa.normalizedE164 || wa.phoneNumber}</span>
                      <span className="font-mono text-[#9297A1]">{formatFirestoreDate(wa.createdAt)}</span>
                    </div>
                    <p className="text-[#9297A1] mt-1 line-clamp-2">{wa.messageText}</p>
                  </div>
                ))}
                {leadInteractions.map((inter) => (
                  <div key={inter.id} className="p-3 rounded bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] flex justify-between gap-4">
                    <div>
                      <span className="font-mono uppercase text-[10px] text-[#D92332] mr-2">{inter.channel}</span>
                      <span>{inter.summary}</span>
                    </div>
                    <span className="font-mono text-[#9297A1] shrink-0">{formatFirestoreDate(inter.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Score Breakdown, Contacts, Notes, Follow-ups */}
        <div className="space-y-6">
          {/* F: Score commercial */}
          <section className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold">F. Score commercial détaillé</h2>
            <div className="flex items-baseline justify-between">
              <span className="font-mono tabular-nums text-3xl font-bold text-[#D92332]">{lead.score}/100</span>
              <span className="text-xs text-[#9297A1]">Confiance IA : {lead.confidenceLevel ?? 75}%</span>
            </div>
            {latestAnalysis?.scoreBreakdown ? (
              <div className="space-y-1.5 text-xs pt-2 border-t border-[#30323A]">
                <div className="flex justify-between">
                  <span className="text-[#9297A1]">Intention d’achat (max 30)</span>
                  <span className="font-mono">{latestAnalysis.scoreBreakdown.buyingIntent}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9297A1]">Correspondance services (max 25)</span>
                  <span className="font-mono">{latestAnalysis.scoreBreakdown.serviceMatch}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9297A1]">Signal récent (max 15)</span>
                  <span className="font-mono">{latestAnalysis.scoreBreakdown.recentSignal}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9297A1]">Budget / Projet (max 10)</span>
                  <span className="font-mono">{latestAnalysis.scoreBreakdown.budgetOrProject}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9297A1]">Contacts vérifiables (max 10)</span>
                  <span className="font-mono">{latestAnalysis.scoreBreakdown.verifiableContacts}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9297A1]">Fiabilité source (max 10)</span>
                  <span className="font-mono">{latestAnalysis.scoreBreakdown.sourceReliability}</span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-[#9297A1]">Lancez l’analyse IA pour obtenir la décomposition pondérée.</p>
            )}
          </section>

          {/* G & H: Sources et Coordonnées */}
          <section className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-3 text-xs">
            <h2 className="font-display text-sm font-semibold">G &amp; H. Coordonnées &amp; Provenance</h2>
            <div className="space-y-2">
              <div>
                <span className="text-[#9297A1]">E-mail : </span>
                <span className="font-mono">{lead.email || 'Non disponible'}</span>
              </div>
              <div>
                <span className="text-[#9297A1]">Téléphone : </span>
                <span className="font-mono">{lead.phone || 'Non disponible'}</span>
              </div>
              <div>
                <span className="text-[#9297A1]">WhatsApp : </span>
                <span className="font-mono">{lead.whatsapp || 'Non disponible'}</span>
              </div>
              <div>
                <span className="text-[#9297A1]">Source : </span>
                <span>{lead.source || '—'}</span>
              </div>
              {lead.originalUrl && (
                <a
                  href={lead.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#D92332] hover:underline break-all block"
                >
                  {lead.originalUrl}
                </a>
              )}
            </div>
          </section>

          {/* J: Notes commerciales */}
          <section className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold">J. Notes commerciales</h2>
            <textarea
              rows={4}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Ajoutez vos observations commerciales..."
              className="w-full p-2.5 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded text-xs"
            />
            <button
              onClick={handleSaveNotes}
              className="px-3 py-1.5 bg-[#202228] hover:bg-[#30323A] border border-[#30323A] text-white text-xs rounded"
            >
              Enregistrer les notes
            </button>
          </section>

          {/* K: Programmer une relance */}
          <section className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold flex items-center gap-1.5">
              <CalendarClock className="w-4 h-4 text-[#D92332]" />
              <span>K. Relances programmées</span>
            </h2>
            <form onSubmit={handleAddFollowUp} className="space-y-2 text-xs">
              <input
                type="date"
                required
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
              />
              <select
                value={followUpChannel}
                onChange={(e) => setFollowUpChannel(e.target.value as 'email' | 'whatsapp' | 'phone' | 'meeting')}
                className="w-full px-2.5 py-1.5 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
              >
                <option value="email">E-mail</option>
                <option value="whatsapp">WhatsApp</option>
                <option value="phone">Téléphone</option>
                <option value="meeting">Visio / Rendez-vous</option>
              </select>
              <input
                type="text"
                placeholder="Objet de la relance..."
                value={followUpNote}
                onChange={(e) => setFollowUpNote(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
              />
              <button type="submit" className="w-full py-1.5 bg-[#D92332] text-white rounded font-medium">
                Programmer la relance
              </button>
            </form>
            {leadFollowUps.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-[#30323A] text-xs">
                {leadFollowUps.map((f) => (
                  <div key={f.id} className="flex justify-between text-[#9297A1]">
                    <span>
                      {f.dueDate} · {f.channel}
                    </span>
                    <span>{f.completed ? 'Fait' : 'Prévu'}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Email Modal */}
      {showEmailModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-[#191B20] border border-[#30323A] rounded-lg max-w-xl w-full p-6 space-y-4 text-[#F5F5F5]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Préparer &amp; Envoyer un e-mail</h3>
              <button onClick={() => setShowEmailModal(false)} className="text-xs text-[#9297A1]">
                Fermer
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[#9297A1] mb-1">Destinataire</label>
                <input
                  type="email"
                  value={emailTo}
                  onChange={(e) => setEmailTo(e.target.value)}
                  placeholder="contact@entreprise.com"
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                />
              </div>
              <div>
                <label className="block text-[#9297A1] mb-1">Modèle</label>
                <select
                  value={emailTemplate}
                  onChange={(e) => setEmailTemplate(e.target.value)}
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
                >
                  {EMAIL_TEMPLATES.map((tpl) => (
                    <option key={tpl.id} value={tpl.id}>
                      {tpl.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGenerateEmailDraft}
              disabled={emailBusy}
              className="px-3 py-1.5 bg-[#202228] border border-[#30323A] rounded text-xs inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D92332]" />
              <span>Rédiger avec Hunter AI</span>
            </button>

            <div className="space-y-2 text-xs">
              <input
                value={emailSubject}
                onChange={(e) => setEmailSubject(e.target.value)}
                placeholder="Objet de l’e-mail"
                className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
              />
              <textarea
                rows={7}
                value={emailBody}
                onChange={(e) => setEmailBody(e.target.value)}
                placeholder="Contenu personnalisé..."
                className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
              />
            </div>

            {emailStatusMsg && <div className="text-xs text-amber-300">{emailStatusMsg}</div>}

            <div className="flex justify-end gap-2">
              <button
                onClick={handleSendEmail}
                disabled={emailBusy || !emailTo || !emailSubject || !emailBody}
                className="px-4 py-2 bg-[#D92332] hover:bg-[#B91F2C] disabled:opacity-50 text-white text-xs font-medium rounded inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Envoyer via Resend</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Modal */}
      {showWaModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#191B20] border border-[#30323A] rounded-lg max-w-lg w-full p-6 space-y-4 text-[#F5F5F5]">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold">Contact WhatsApp</h3>
              <button onClick={() => setShowWaModal(false)} className="text-xs text-[#9297A1]">
                Fermer
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <label className="block text-[#9297A1]">Numéro professionnel (normalisation E.164)</label>
              <input
                value={waPhone}
                onChange={(e) => setWaPhone(e.target.value)}
                placeholder="Ex: +2290140068605 ou 0140068605"
                className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded font-mono"
              />
              <div className="text-[11px] text-[#9297A1]">
                Format normalisé :{' '}
                {normalizePhoneToWhatsApp(waPhone, settings.whatsappCountryCode || '+229').formattedDisplay || '—'} (
                inscription WhatsApp non vérifiée automatiquement sans Cloud API)
              </div>
            </div>
            <div className="space-y-2 text-xs">
              <label className="block text-[#9297A1]">Message personnalisé</label>
              <textarea
                rows={5}
                value={waMessage}
                onChange={(e) => setWaMessage(e.target.value)}
                className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded"
              />
            </div>

            {waStatusMsg && <div className="text-xs text-emerald-300">{waStatusMsg}</div>}

            <div className="flex flex-wrap justify-end gap-2">
              {activeWaLogId && (
                <button
                  onClick={async () => {
                    await updateWhatsappStatus(activeWaLogId, {
                      status: 'réponse_reçue',
                      outcome: 'Confirmé par l’administrateur',
                    });
                    await updateLead(lead.id, { status: 'Contacté' });
                    setWaStatusMsg('Statut mis à jour : contact confirmé.');
                  }}
                  className="px-3 py-2 bg-[#202228] border border-[#30323A] text-xs rounded"
                >
                  Marquer comme contacté / répondu
                </button>
              )}
              <button
                onClick={handleOpenWaMe}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Ouvrir WhatsApp (wa.me)</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
