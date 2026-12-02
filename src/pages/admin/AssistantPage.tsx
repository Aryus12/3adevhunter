import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Bot, Loader2, Send } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { apiRequest } from '../../lib/apiClient';
import { db } from '../../lib/firebase';
import type { Inquiry, Lead, ServiceItem } from '../../shared/types';

interface AssistantProps {
  leads: Lead[];
  inquiries: Inquiry[];
  services: ServiceItem[];
}

const QUICK_COMMANDS = [
  'Quels prospects dois-je contacter en priorité aujourd’hui ?',
  'Quels sont les meilleurs prospects découverts récemment ?',
  'Prépare un e-mail professionnel pour mon meilleur prospect.',
  'Rédige un message WhatsApp adapté à mon prospect le mieux noté.',
  'Comment puis-je obtenir le contrat avec le prospect sélectionné ?',
];

export function AssistantPage({ leads, inquiries, services }: AssistantProps) {
  const { user } = useAuth();
  const [selectedLeadId, setSelectedLeadId] = useState('');
  const [messages, setMessages] = useState<Array<{ role: 'user' | 'assistant'; content: string }>>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  const activeServices = services.filter((s) => s.active).map((s) => s.name);

  const sendMessage = async (text: string) => {
    const clean = text.trim();
    if (!clean || !user) return;
    const nextHistory = [...messages, { role: 'user' as const, content: clean }];
    setMessages(nextHistory);
    setInput('');
    setBusy(true);

    try {
      const selectedLead = leads.find((l) => l.id === selectedLeadId);
      const contextLeads = selectedLead
        ? [selectedLead, ...leads.filter((l) => l.id !== selectedLeadId).slice(0, 20)]
        : [...leads].sort((a, b) => b.score - a.score).slice(0, 30);

      const compactLeads = contextLeads.map((l) => ({
        id: l.id,
        companyName: l.companyName,
        country: l.country,
        sector: l.sector,
        website: l.website,
        identifiedNeed: l.identifiedNeed,
        recommendedService: l.recommendedService,
        score: l.score,
        status: l.status,
        buyingIntentLevel: l.buyingIntentLevel,
        email: l.email,
        whatsapp: l.whatsapp,
      }));

      const compactInquiries = inquiries.slice(0, 10).map((i) => ({
        referenceCode: i.referenceCode,
        company: i.company || `${i.firstName} ${i.lastName}`,
        country: i.country,
        serviceType: i.serviceType,
        status: i.status,
      }));

      const resp = await apiRequest<{ reply: string }>('/api/ai/assistant', {
        method: 'POST',
        body: JSON.stringify({
          message: clean,
          history: nextHistory,
          leadsContext: compactLeads,
          inquiriesContext: compactInquiries,
          activeServices,
        }),
      });

      const updated = [...nextHistory, { role: 'assistant' as const, content: resp.reply }];
      setMessages(updated);

      await addDoc(collection(db, 'assistant_threads'), {
        title: clean.slice(0, 120),
        leadId: selectedLeadId || '',
        messages: updated.slice(-20).map((m) => `${m.role}: ${m.content}`),
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    } catch (err) {
      setMessages([
        ...nextHistory,
        {
          role: 'assistant',
          content: err instanceof Error ? err.message : 'Erreur lors de la réponse Hunter AI.',
        },
      ]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight">Sales Assistant — Hunter AI</h1>
          <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
            Stratégie commerciale, rédaction d’e-mails, réponses WhatsApp et priorisation à partir de votre CRM réel.
          </p>
        </div>

        <select
          value={selectedLeadId}
          onChange={(e) => setSelectedLeadId(e.target.value)}
          className="px-3 py-2 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-xs max-w-xs"
        >
          <option value="">Contexte global du CRM ({leads.length} prospects)</option>
          {leads.slice(0, 50).map((l) => (
            <option key={l.id} value={l.id}>
              {l.companyName} ({l.score}/100)
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap gap-2">
        {QUICK_COMMANDS.map((cmd) => (
          <button
            key={cmd}
            onClick={() => sendMessage(cmd)}
            disabled={busy}
            className="text-xs px-3 py-1.5 bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-md hover:border-[#D92332] transition-colors"
          >
            {cmd}
          </button>
        ))}
      </div>

      <div className="bg-white dark:bg-[#191B20] border border-[#E2E4E9] dark:border-[#30323A] rounded-lg flex flex-col h-[540px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-sm text-[#9297A1] space-y-2">
              <Bot className="w-8 h-8 text-[#D92332]" />
              <p className="max-w-md">
                Posez une question sur vos prospects, demandez un pitch commercial, un devis structuré ou un message
                WhatsApp/e-mail basé sur les données réelles de Firestore.
              </p>
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[85%] rounded-lg px-4 py-3 text-sm whitespace-pre-wrap ${
                    m.role === 'user'
                      ? 'bg-[#D92332] text-white'
                      : 'bg-[#F9FAFB] dark:bg-[#202228] border border-[#E2E4E9] dark:border-[#30323A]'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))
          )}
          {busy && (
            <div className="flex items-center gap-2 text-xs text-[#9297A1]">
              <Loader2 className="w-4 h-4 animate-spin text-[#D92332]" />
              <span>Hunter AI analyse vos données CRM...</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendMessage(input);
          }}
          className="p-3 border-t border-[#E2E4E9] dark:border-[#30323A] flex gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ex : Analyse ce prospect et explique-moi ce que je peux lui vendre..."
            className="flex-1 px-3.5 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#E2E4E9] dark:border-[#30323A] rounded-md text-sm outline-none focus:border-[#D92332]"
          />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            className="px-4 py-2 bg-[#D92332] hover:bg-[#B91F2C] disabled:opacity-50 text-white text-sm font-medium rounded-md inline-flex items-center gap-1.5"
          >
            <Send className="w-4 h-4" />
            <span>Envoyer</span>
          </button>
        </form>
      </div>
    </div>
  );
}
