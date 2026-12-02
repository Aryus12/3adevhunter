import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Database, Plus, Shield, Trash2 } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useThemeLang } from '../../contexts/ThemeLangContext';
import {
  clearIsolatedDemoRecords,
  deleteServiceItem,
  saveServiceItem,
  saveSettings,
  seedIsolatedDemoRecords,
} from '../../lib/firestoreRepo';
import { normalizePhoneToWhatsApp } from '../../shared/constants';
import type { PlatformSettings, ServiceItem } from '../../shared/types';

export function SettingsPage({
  initialTab = 'profile',
  settings,
  services,
}: {
  initialTab?: 'profile' | 'services' | 'security' | 'api';
  settings: PlatformSettings;
  services: ServiceItem[];
}) {
  const { user } = useAuth();
  const { setTheme, setLang } = useThemeLang();
  const [tab, setTab] = useState<'profile' | 'services' | 'security' | 'api'>(initialTab);
  const [form, setForm] = useState<PlatformSettings>(settings);
  const [savedNotice, setSavedNotice] = useState('');

  const [newServiceName, setNewServiceName] = useState('');
  const [newServiceCategory, setNewServiceCategory] = useState('Sur mesure');
  const [newServiceDesc, setNewServiceDesc] = useState('');

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    setForm(settings);
  }, [settings]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const norm = normalizePhoneToWhatsApp(form.whatsappDisplay, form.whatsappCountryCode || '+229');
    const updated: PlatformSettings = {
      ...form,
      whatsappE164: norm.valid ? norm.e164Digits : form.whatsappE164,
    };
    await saveSettings(updated);
    setTheme(updated.themeMode);
    setLang(updated.defaultLanguage);
    setSavedNotice('Paramètres 3ADev Innovation enregistrés dans Firestore.');
  };

  const handleAddService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newServiceName.trim()) return;
    const id = `srv_${Date.now()}`;
    await saveServiceItem(id, {
      name: newServiceName.trim(),
      nameEn: newServiceName.trim(),
      category: newServiceCategory,
      description: newServiceDesc.trim(),
      active: true,
      sortOrder: services.length + 1,
    });
    setNewServiceName('');
    setNewServiceDesc('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight">Paramètres &amp; Gouvernance</h1>
        <p className="text-sm text-[#6B7280] dark:text-[#9297A1]">
          Identité 3ADev Innovation, catalogue de services utilisé par Hunter AI, quotas, sécurité et mode DEMO.
        </p>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-[#30323A] pb-3">
        {(
          [
            ['profile', 'Profil & Coordonnées'],
            ['services', `Services (${services.length})`],
            ['security', 'Sécurité, Quotas & DEMO'],
            ['api', 'Connecteurs & API'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors ${
              tab === k ? 'bg-[#D92332] text-white' : 'bg-[#191B20] text-[#9297A1] hover:text-white'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {savedNotice && (
        <div className="p-3 rounded bg-emerald-500/10 border border-emerald-500/40 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          <span>{savedNotice}</span>
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-4 text-xs max-w-3xl"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[#9297A1] mb-1">Entreprise</label>
              <input
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
              />
            </div>
            <div>
              <label className="block text-[#9297A1] mb-1">Domaine public Inbound</label>
              <input
                value={form.publicDomain}
                onChange={(e) => setForm({ ...form, publicDomain: e.target.value })}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded font-mono"
              />
            </div>
            <div>
              <label className="block text-[#9297A1] mb-1">Adresse e-mail commerciale</label>
              <input
                type="email"
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded font-mono"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[#9297A1] mb-1">Indicatif</label>
                <input
                  value={form.whatsappCountryCode}
                  onChange={(e) => setForm({ ...form, whatsappCountryCode: e.target.value })}
                  placeholder="+229"
                  className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded font-mono"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[#9297A1] mb-1">Numéro WhatsApp</label>
                <input
                  value={form.whatsappDisplay}
                  onChange={(e) => setForm({ ...form, whatsappDisplay: e.target.value })}
                  placeholder="0140068605"
                  className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded font-mono"
                />
              </div>
            </div>
            <div>
              <label className="block text-[#9297A1] mb-1">Langue par défaut</label>
              <select
                value={form.defaultLanguage}
                onChange={(e) => setForm({ ...form, defaultLanguage: e.target.value as 'fr' | 'en' })}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
              >
                <option value="fr">Français</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className="block text-[#9297A1] mb-1">Thème par défaut</label>
              <select
                value={form.themeMode}
                onChange={(e) => setForm({ ...form, themeMode: e.target.value as 'dark' | 'light' })}
                className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
              >
                <option value="dark">Sombre (Obsidienne)</option>
                <option value="light">Clair</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[#9297A1] mb-1">Slogan</label>
            <input
              value={form.slogan}
              onChange={(e) => setForm({ ...form, slogan: e.target.value })}
              className="w-full px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            />
          </div>

          <button type="submit" className="px-5 py-2.5 bg-[#D92332] hover:bg-[#B91F2C] text-white rounded font-medium">
            Enregistrer le profil
          </button>
        </form>
      )}

      {tab === 'services' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddService}
            className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs"
          >
            <input
              required
              value={newServiceName}
              onChange={(e) => setNewServiceName(e.target.value)}
              placeholder="Nom du service à ajouter..."
              className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            />
            <input
              value={newServiceCategory}
              onChange={(e) => setNewServiceCategory(e.target.value)}
              placeholder="Catégorie"
              className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            />
            <input
              value={newServiceDesc}
              onChange={(e) => setNewServiceDesc(e.target.value)}
              placeholder="Description courte..."
              className="px-3 py-2 bg-[#F9FAFB] dark:bg-[#101114] border border-[#30323A] rounded"
            />
            <button type="submit" className="px-4 py-2 bg-[#D92332] text-white rounded font-medium inline-flex items-center justify-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              <span>Ajouter un service</span>
            </button>
          </form>

          <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg divide-y divide-[#30323A]">
            {services.map((srv) => (
              <div key={srv.id} className="p-4 flex items-center justify-between gap-4 text-xs">
                <div>
                  <div className="font-semibold text-sm">{srv.name}</div>
                  <div className="text-[#9297A1]">
                    {srv.category} · {srv.description}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => saveServiceItem(srv.id, { ...srv, active: !srv.active })}
                    className={`px-3 py-1 rounded border ${
                      srv.active
                        ? 'border-emerald-500/40 text-emerald-400'
                        : 'border-[#30323A] text-[#9297A1]'
                    }`}
                  >
                    {srv.active ? 'Actif' : 'Désactivé'}
                  </button>
                  <button
                    onClick={() => deleteServiceItem(srv.id)}
                    className="p-1.5 text-[#9297A1] hover:text-[#D92332]"
                    title="Supprimer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'security' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
          <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 font-display text-sm font-semibold">
              <Shield className="w-4 h-4 text-[#D92332]" />
              <span>Quotas &amp; Sécurité Firestore</span>
            </div>
            <p className="text-[#9297A1]">
              Les règles Firestore interdisent toute lecture publique des prospects et demandes clients. Seuls les
              administrateurs vérifiés peuvent accéder au CRM.
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-[#9297A1] mb-1">Quota recherches / jour</label>
                <input
                  type="number"
                  value={form.dailySearchQuota}
                  onChange={(e) => setForm({ ...form, dailySearchQuota: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded font-mono"
                />
              </div>
              <div>
                <label className="block text-[#9297A1] mb-1">Quota analyses IA / jour</label>
                <input
                  type="number"
                  value={form.dailyAiQuota}
                  onChange={(e) => setForm({ ...form, dailyAiQuota: Number(e.target.value) })}
                  className="w-full px-3 py-2 bg-[#101114] border border-[#30323A] rounded font-mono"
                />
              </div>
            </div>
            <button
              onClick={() => saveSettings(form).then(() => setSavedNotice('Quotas mis à jour.'))}
              className="px-4 py-2 bg-[#202228] border border-[#30323A] text-white rounded"
            >
              Sauvegarder les quotas
            </button>
          </div>

          <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-5 space-y-3">
            <div className="flex items-center gap-2 font-display text-sm font-semibold">
              <Database className="w-4 h-4 text-amber-400" />
              <span>Environnement de démonstration séparé (DEMO)</span>
            </div>
            <p className="text-[#9297A1]">
              Les fiches DEMO sont marquées <code className="font-mono">isDemo: true</code> et isolées des prospects
              réels pour vos tests et présentations.
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <button
                onClick={async () => {
                  if (!user) return;
                  const n = await seedIsolatedDemoRecords(user.uid);
                  setSavedNotice(n > 0 ? `${n} fiches DEMO créées.` : 'Les fiches DEMO existent déjà.');
                }}
                className="px-3.5 py-2 bg-amber-500/15 border border-amber-500/40 text-amber-300 rounded font-medium"
              >
                Charger fiches DEMO
              </button>
              <button
                onClick={async () => {
                  const n = await clearIsolatedDemoRecords();
                  setSavedNotice(`${n} fiches DEMO supprimées.`);
                }}
                className="px-3.5 py-2 bg-[#202228] border border-[#30323A] text-white rounded"
              >
                Purger l’environnement DEMO
              </button>
            </div>
          </div>
        </div>
      )}

      {tab === 'api' && (
        <div className="bg-white dark:bg-[#191B20] border border-[#30323A] rounded-lg p-6 space-y-3 text-sm">
          <p className="text-[#9297A1]">
            Consultez et testez l’état réel de chaque connecteur (Gemini, Brave Search, Tavily, Google Places, Resend,
            WhatsApp Cloud API) sur la page Connecteurs API.
          </p>
          <Link
            to="/integrations"
            className="inline-block px-4 py-2 bg-[#D92332] text-white text-xs font-medium rounded-md"
          >
            Ouvrir les Connecteurs API →
          </Link>
        </div>
      )}
    </div>
  );
}
