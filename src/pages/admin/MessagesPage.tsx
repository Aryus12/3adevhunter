import React, { useState } from 'react';
import { Mail, MessageCircle, Send } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import {
  formatFirestoreDate,
  saveEmailMessage,
  saveWhatsappConversation,
  updateWhatsappStatus,
} from '../../lib/firestoreRepo';
import { buildWaMeUrl, normalizePhoneToWhatsApp } from '../../shared/constants';
import type {
  EmailMessageRecord,
  Lead,
  PlatformSettings,
  WhatsappConversationRecord,
} from '../../shared/types';

export function MessagesPage({
  leads,
  emails,
  whatsappLogs,
  settings,
}: {
  leads: Lead[];
  emails: EmailMessageRecord[];
  whatsappLogs: WhatsappConversationRecord[];
  settings: PlatformSettings;
}) {
  const { user } = useAuth();
  const [tab, setTab] = useState<'whatsapp' | 'email'>('whatsapp');

  // Quick WhatsApp State
  const [waLeadId, setWaLeadId] = useState('');
  const [waPhone, setWaPhone] = useState(settings.whatsappDisplay || '0140068605');
  const [waText, setWaText] = useState('');
  const [waNotice, setWaNotice] = useState('');

  // Quick Email State
  const [emLeadId, setEmLeadId] = useState('');
  const [emTo, setEmTo] = useState('');
  const [emSubject, setEmSubject] = useState('');
  const [emBody, setEmBody] = useState('');
  const [emNotice, setEmNotice] = useState('');

  const handleSelectWaLead = (id: string) => {
    setWaLeadId(id);
    const l = leads.find((x) => x.id === id);
    if (l) {
      setWaPhone(l.whatsapp || l.phone || '');
      setWaText(
        `Bonjour ${l.companyName}, ici ${settings.companyName}. Suite à notre analyse concernant ${l.recommendedService || 'vos projets numériques'}, seriez-vous disponible pour un échange ?`
      );
    }
  };

  const handleOpenWaMe = async () => {
    if (!user) return;
    const norm = normalizePhoneToWhatsApp(waPhone, settings.whatsappCountryCode || '+229');
    if (!norm.valid) {
      setWaNotice(norm.error || 'Numéro invalide');
      return;
    }
    const url = buildWaMeUrl(norm.e164Digits, waText);
    await saveWhatsappConversation({
      leadId: waLeadId || '',
      phoneNumber: waPhone,
      normalizedE164: norm.formattedDisplay,
      messageText: waText,
      waMeUrl: url,
      mode: 'wa_me',
      status: 'lien_ouvert',
      openedAt: new Date().toISOString(),
      createdBy: user.uid,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
    setWaNotice(`Lien wa.me ouvert pour ${norm.formattedDisplay}. Statut enregistré : "lien_ouvert" (envoi non présumé).`);
  };

  const handleSendCloudWa = async () => {
    if (!user) return;
    const norm = normalizePhoneToWhatsApp(waPhone, settings.whatsappCountryCode || '+229');
    if (!norm.valid) {
      setWaNotice(norm.error || 'Numéro invalide');
      return;
    }
    const resp = await fetch('/api/whatsapp/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await user.getIdToken()}`,
      },
      body: JSON.stringify({ toE164Digits: norm.e164Digits, messageText: waText }),
    });
    const data = (await resp.json()) as { ok?: boolean; error?: string };
    await saveWhatsappConversation({
      leadId: waLeadId || '',
      phoneNumber: waPhone,
      normalizedE164: norm.formattedDisplay,
      messageText: waText,
      mode: 'cloud_api',
      status: data.ok ? 'envoyé_api' : 'échoué',
      outcome: data.ok ? 'Envoyé via WhatsApp Cloud API' : data.error || 'Échec',
      createdBy: user.uid,
    });
    setWaNotice(data.ok ? 'Message envoyé via WhatsApp Business Cloud API.' : data.error || 'Configuration Cloud API requise.');
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const resp = await fetch('/api/email/send', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${await user.getIdToken()}`,
      },
      body: JSON.stringify({
        to: emTo,
        subject: emSubject,
        body: emBody,
        replyTo: settings.contactEmail,
      }),
    });
    const data = (await resp.json()) as { ok?: boolean; provider?: string; messageId?: string; error?: string };
    await saveEmailMessage({
      leadId: emLeadId || '',
      toEmail: emTo,
      fromEmail: settings.contactEmail,
      subject: emSubject,
      body: emBody,
      provider: 'Resend',
      providerMessageId: data.messageId || '',
      status: data.ok ? 'envoyé' : 'échoué',
      errorMessage: data.ok ? '' : data.error || '',
      createdBy: user.uid,
    });
    setEmNotice(data.ok ? `E-mail envoyé (ID: ${data.messageId}).` : data.error || 'Configuration Resend requise.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Communications WhatsApp &amp; E-mail</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            Suivi honnête des liens wa.me préparés, envois Cloud API et e-mails commerciaux Resend.
          </p>
        </div>

        <div className="flex items-center p-1 bg-white dark:bg-[#191B20] border border-[#30323A] rounded-md self-start">
          <button
            onClick={() => setTab('whatsapp')}
            className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 ${
              tab === 'whatsapp' ? 'bg-[#D92332] text-white' : 'text-[#9297A1]'
            }`}
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>WhatsApp ({whatsappLogs.length})</span>
          </button>
          <button
            onClick={() => setTab('email')}
            className={`px-3 py-1.5 text-xs font-medium rounded flex items-center gap-1.5 ${
              tab === 'email' ? 'bg-[#D92332] text-white' : 'text-[#9297A1]'
            }`}
          >
            <Mail className="w-3.5 h-3.5" />
            <span>E-mails ({emails.length})</span>
          </button>
        </div>
      </div>

      {tab === 'whatsapp' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-4 text-xs">
            <h2 className="font-display text-sm font-semibold">Préparer un message WhatsApp</h2>
            <select
              value={waLeadId}
              onChange={(e) => handleSelectWaLead(e.target.value)}
              className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            >
              <option value="">Sélectionner un prospect (optionnel)</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.companyName} ({l.whatsapp || l.phone || 'sans numéro'})
                </option>
              ))}
            </select>
            <input
              value={waPhone}
              onChange={(e) => setWaPhone(e.target.value)}
              placeholder="Numéro WhatsApp (ex: 0140068605 ou +2290140068605)"
              className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded font-mono"
            />
            <textarea
              rows={5}
              value={waText}
              onChange={(e) => setWaText(e.target.value)}
              placeholder="Message personnalisé..."
              className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            />
            {waNotice && <div className="text-amber-300">{waNotice}</div>}
            <div className="flex flex-wrap gap-2">
              <button
                onClick={handleOpenWaMe}
                disabled={!waText.trim()}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded font-medium inline-flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Ouvrir wa.me</span>
              </button>
              <button
                onClick={handleSendCloudWa}
                disabled={!waText.trim()}
                className="px-4 py-2 bg-[#202228] border border-[#30323A] text-white rounded font-medium"
              >
                Envoyer via Cloud API
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3 text-xs">
            <h2 className="font-display text-sm font-semibold">Journal des conversations WhatsApp</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {whatsappLogs.length === 0 ? (
                <div className="text-[#9297A1] py-6 text-center">Aucune conversation enregistrée.</div>
              ) : (
                whatsappLogs.map((w) => (
                  <div key={w.id} className="p-3 rounded bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] space-y-1.5">
                    <div className="flex justify-between font-medium">
                      <span className="font-mono">{w.normalizedE164 || w.phoneNumber}</span>
                      <span>{w.status}</span>
                    </div>
                    <p className="text-[#9297A1] line-clamp-2">{w.messageText}</p>
                    <div className="flex items-center justify-between pt-1">
                      <span className="font-mono text-[#9297A1]">{formatFirestoreDate(w.createdAt)}</span>
                      {w.status === 'lien_ouvert' && (
                        <button
                          onClick={() => updateWhatsappStatus(w.id, { status: 'réponse_reçue', outcome: 'Confirmé' })}
                          className="text-[#D92332] hover:underline"
                        >
                          Confirmer réponse reçue
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSendEmail}
            className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3 text-xs"
          >
            <h2 className="font-display text-sm font-semibold">Envoyer un e-mail via Resend</h2>
            <select
              value={emLeadId}
              onChange={(e) => {
                setEmLeadId(e.target.value);
                const l = leads.find((x) => x.id === e.target.value);
                if (l?.email) setEmTo(l.email);
              }}
              className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            >
              <option value="">Prospect associé (optionnel)</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.companyName} ({l.email || 'sans e-mail'})
                </option>
              ))}
            </select>
            <input
              type="email"
              required
              value={emTo}
              onChange={(e) => setEmTo(e.target.value)}
              placeholder="Destinataire"
              className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            />
            <input
              required
              value={emSubject}
              onChange={(e) => setEmSubject(e.target.value)}
              placeholder="Objet"
              className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            />
            <textarea
              required
              rows={6}
              value={emBody}
              onChange={(e) => setEmBody(e.target.value)}
              placeholder="Corps de l’e-mail..."
              className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            />
            {emNotice && <div className="text-amber-300">{emNotice}</div>}
            <button
              type="submit"
              className="px-4 py-2 bg-[#D92332] hover:bg-[#B91F2C] text-white rounded font-medium inline-flex items-center gap-1.5"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Envoyer l’e-mail</span>
            </button>
          </form>

          <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3 text-xs">
            <h2 className="font-display text-sm font-semibold">Historique des e-mails</h2>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {emails.length === 0 ? (
                <div className="text-[#9297A1] py-6 text-center">Aucun e-mail enregistré.</div>
              ) : (
                emails.map((em) => (
                  <div key={em.id} className="p-3 rounded bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] space-y-1">
                    <div className="flex justify-between font-medium">
                      <span>{em.subject}</span>
                      <span>{em.status}</span>
                    </div>
                    <div className="text-[#9297A1]">À : {em.toEmail}</div>
                    {em.errorMessage && <div className="text-amber-400">{em.errorMessage}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
