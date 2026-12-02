import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Loader2, Paperclip, Send } from 'lucide-react';
import { submitPublicInquiry } from '../../lib/firestoreRepo';
import { ALL_COUNTRIES, SECTORS } from '../../shared/constants';
import type { PlatformSettings } from '../../shared/types';

const REQUEST_TYPES = [
  'Site web',
  'E-commerce',
  'Application mobile',
  'Application web',
  'Logiciel',
  'Automatisation',
  'Refonte',
  'Maintenance',
  'Autre',
];

const ALLOWED_MIMES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'text/plain',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
];

export function RequestProjectPage({ settings }: { settings: PlatformSettings }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefillService = searchParams.get('service') || '';

  const [form, setForm] = useState({
    lastName: '',
    firstName: '',
    company: '',
    country: 'Bénin',
    city: '',
    email: '',
    phone: '',
    whatsapp: '',
    sector: SECTORS[0],
    serviceType: REQUEST_TYPES.includes(prefillService) ? prefillService : REQUEST_TYPES[0],
    description: prefillService ? `Projet souhaité : ${prefillService}\n` : '',
    estimatedBudget: '',
    desiredTimeline: '1 à 3 mois',
    consentAccepted: false,
  });

  const [attachments, setAttachments] = useState<Array<{ fileName: string; mimeType: string; sizeBytes: number }>>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    const valid: Array<{ fileName: string; mimeType: string; sizeBytes: number }> = [];
    for (const f of files) {
      if (!ALLOWED_MIMES.includes(f.type)) {
        setError(`Format non autorisé pour ${f.name} (PDF, PNG, JPG, TXT ou DOCX uniquement).`);
        continue;
      }
      if (f.size > 10 * 1024 * 1024) {
        setError(`Fichier ${f.name} trop volumineux (max 10 Mo).`);
        continue;
      }
      valid.push({ fileName: f.name, mimeType: f.type, sizeBytes: f.size });
    }
    setAttachments(valid);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!form.consentAccepted) {
      setError('Veuillez accepter le traitement confidentiel de vos données.');
      return;
    }

    setBusy(true);
    try {
      const resp = await fetch('/api/public/validate-inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          consentAccepted: true,
          attachments,
        }),
      });
      const data = (await resp.json()) as {
        ok?: boolean;
        referenceCode?: string;
        sanitized?: typeof form & { whatsapp: string };
        error?: string;
      };
      if (!resp.ok || !data.ok || !data.referenceCode || !data.sanitized) {
        throw new Error(data.error || 'Validation impossible.');
      }

      await submitPublicInquiry({
        referenceCode: data.referenceCode,
        lastName: data.sanitized.lastName,
        firstName: data.sanitized.firstName,
        company: data.sanitized.company || '',
        country: data.sanitized.country,
        city: data.sanitized.city || '',
        email: data.sanitized.email,
        phone: data.sanitized.phone || '',
        whatsapp: data.sanitized.whatsapp || '',
        sector: data.sanitized.sector || '',
        serviceType: data.sanitized.serviceType,
        description: data.sanitized.description,
        estimatedBudget: data.sanitized.estimatedBudget || '',
        desiredTimeline: data.sanitized.desiredTimeline || '',
        consentAccepted: true,
        attachments,
      });

      navigate('/public/thank-you', {
        state: { referenceCode: data.referenceCode, company: form.company },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de l’envoi de votre demande.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[900px] mx-auto px-6 py-14 space-y-8">
      <div className="space-y-2">
        <div className="text-xs font-mono text-[#D92332]">{settings.companyName} · Demande de devis</div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Décrivez votre projet numérique</h1>
        <p className="text-sm text-[#9297A1]">
          Vos informations restent strictement confidentielles et servent uniquement à préparer votre proposition
          technique.
        </p>
      </div>

      {error && (
        <div className="p-4 rounded-md bg-[#D92332]/10 border border-[#D92332]/40 text-xs text-red-300">{error}</div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-[#191B20] border border-[#30323A] rounded-lg p-6 sm:p-8 space-y-6 text-xs"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[#9297A1] mb-1">Nom *</label>
            <input
              required
              value={form.lastName}
              onChange={(e) => setForm({ ...form, lastName: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">Prénom *</label>
            <input
              required
              value={form.firstName}
              onChange={(e) => setForm({ ...form, firstName: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">Entreprise / Organisation</label>
            <input
              value={form.company}
              onChange={(e) => setForm({ ...form, company: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">Secteur d’activité</label>
            <select
              value={form.sector}
              onChange={(e) => setForm({ ...form, sector: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            >
              {SECTORS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">Pays *</label>
            <select
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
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
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">E-mail professionnel *</label>
            <input
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">Téléphone</label>
            <input
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">WhatsApp</label>
            <input
              value={form.whatsapp}
              onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
              placeholder="+229..."
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">Type de prestation *</label>
            <select
              value={form.serviceType}
              onChange={(e) => setForm({ ...form, serviceType: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            >
              {REQUEST_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">Budget estimatif (facultatif)</label>
            <input
              value={form.estimatedBudget}
              onChange={(e) => setForm({ ...form, estimatedBudget: e.target.value })}
              placeholder="Ex: 3 000 € - 10 000 €"
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            />
          </div>
          <div>
            <label className="block text-[#9297A1] mb-1">Délai souhaité</label>
            <select
              value={form.desiredTimeline}
              onChange={(e) => setForm({ ...form, desiredTimeline: e.target.value })}
              className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
            >
              <option value="Urgent (< 1 mois)">Urgent (&lt; 1 mois)</option>
              <option value="1 à 3 mois">1 à 3 mois</option>
              <option value="3 à 6 mois">3 à 6 mois</option>
              <option value="Flexible">Flexible</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-[#9297A1] mb-1">Description détaillée du problème ou du projet *</label>
          <textarea
            required
            minLength={10}
            rows={5}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Décrivez vos objectifs, utilisateurs cibles et contraintes..."
            className="w-full px-3 py-2.5 bg-[#101114] border border-[#30323A] rounded text-sm"
          />
        </div>

        <div>
          <label className="block text-[#9297A1] mb-1">Pièces jointes (Cahier des charges PDF, DOCX, captures — max 5 fichiers)</label>
          <label className="flex items-center gap-2 px-4 py-3 bg-[#101114] border border-dashed border-[#30323A] rounded cursor-pointer hover:border-[#D92332]">
            <Paperclip className="w-4 h-4 text-[#9297A1]" />
            <span className="text-[#9297A1]">
              {attachments.length > 0
                ? `${attachments.length} fichier(s) sélectionné(s) : ${attachments.map((a) => a.fileName).join(', ')}`
                : 'Sélectionner des fichiers autorisés'}
            </span>
            <input type="file" multiple className="hidden" onChange={handleFiles} />
          </label>
        </div>

        <label className="flex items-start gap-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={form.consentAccepted}
            onChange={(e) => setForm({ ...form, consentAccepted: e.target.checked })}
            className="mt-0.5 accent-[#D92332]"
          />
          <span className="text-[#9297A1]">
            J’accepte que {settings.companyName} traite mes coordonnées de manière confidentielle afin d’étudier ma
            demande et me répondre par e-mail ou WhatsApp.
          </span>
        </label>

        <button
          type="submit"
          disabled={busy}
          className="px-6 py-3 bg-[#D92332] hover:bg-[#B91F2C] disabled:opacity-50 text-white text-sm font-medium rounded-md inline-flex items-center gap-2"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>{busy ? 'Envoi sécurisé en cours...' : 'Envoyer ma demande de projet'}</span>
        </button>
      </form>
    </div>
  );
}
