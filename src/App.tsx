import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AdminLayout } from './components/AdminLayout';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PublicLayout } from './components/PublicLayout';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeLangProvider } from './contexts/ThemeLangContext';
import {
  subscribeCollection,
  subscribePublicProfile,
  subscribeServiceCatalog,
} from './lib/firestoreRepo';
import { AnalyticsPage } from './pages/admin/AnalyticsPage';
import { AssistantPage } from './pages/admin/AssistantPage';
import { CampaignsPage } from './pages/admin/CampaignsPage';
import { CompaniesPage } from './pages/admin/CompaniesPage';
import { DashboardPage } from './pages/admin/DashboardPage';
import { HunterPage } from './pages/admin/HunterPage';
import { InquiriesPage } from './pages/admin/InquiriesPage';
import { IntegrationsPage } from './pages/admin/IntegrationsPage';
import { KanbanPage } from './pages/admin/KanbanPage';
import { LeadDetailPage } from './pages/admin/LeadDetailPage';
import { LeadsPage } from './pages/admin/LeadsPage';
import { LoginPage } from './pages/admin/LoginPage';
import { MessagesPage } from './pages/admin/MessagesPage';
import { NotificationsPage } from './pages/admin/NotificationsPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import {
  PublicAboutPage,
  PublicContactPage,
  PublicHomePage,
  PublicPrivacyPage,
  PublicProjectsPage,
  PublicServicesPage,
  PublicSolutionsPage,
  PublicThankYouPage,
} from './pages/public/PublicPages';
import { RequestProjectPage } from './pages/public/RequestProjectPage';
import { BRAND, INITIAL_SERVICES } from './shared/constants';
import type {
  Campaign,
  Company,
  EmailMessageRecord,
  FollowUpRecord,
  Inquiry,
  Interaction,
  Lead,
  LeadAnalysis,
  NotificationRecord,
  PlatformSettings,
  SearchJobRecord,
  ServiceItem,
  WebsiteAuditRecord,
  WhatsappConversationRecord,
} from './shared/types';

const DEFAULT_SETTINGS: PlatformSettings = {
  companyName: BRAND.company,
  slogan: BRAND.slogan,
  publicDomain: BRAND.defaultPublicDomain,
  contactEmail: BRAND.defaultEmail,
  whatsappDisplay: BRAND.defaultWhatsappDisplay,
  whatsappCountryCode: BRAND.defaultWhatsappCountryCode,
  whatsappE164: BRAND.defaultWhatsappE164,
  defaultLanguage: 'fr',
  themeMode: 'dark',
  targetCountries: ['Bénin', 'France', 'Canada', 'Sénégal', 'Côte d’Ivoire'],
  dailySearchQuota: 50,
  dailyAiQuota: 200,
};

function ProtectedAdminGate({ children }: { children: React.ReactNode }) {
  const { user, loading, isAdmin, adminChecked } = useAuth();
  if (loading || !adminChecked) {
    return (
      <div className="min-h-screen bg-[#101114] text-[#F5F5F5] flex items-center justify-center text-sm">
        Vérification de session 3ADev Client Hunter...
      </div>
    );
  }
  if (!user || !isAdmin) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  return <Navigate to="/public" replace />;
}

function AppRoutes() {
  const { user, isAdmin, adminChecked } = useAuth();
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_SETTINGS);
  const [services, setServices] = useState<ServiceItem[]>(INITIAL_SERVICES);
  const [demoMode, setDemoMode] = useState(false);

  const [leads, setLeads] = useState<Lead[]>([]);
  const [companies, setCompanies] = useState<Company[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [analyses, setAnalyses] = useState<LeadAnalysis[]>([]);
  const [audits, setAudits] = useState<WebsiteAuditRecord[]>([]);
  const [interactions, setInteractions] = useState<Interaction[]>([]);
  const [emails, setEmails] = useState<EmailMessageRecord[]>([]);
  const [whatsappLogs, setWhatsappLogs] = useState<WhatsappConversationRecord[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [searchJobs, setSearchJobs] = useState<SearchJobRecord[]>([]);

  // Public subscriptions (safe for visitors)
  useEffect(() => {
    const u1 = subscribePublicProfile(setSettings);
    const u2 = subscribeServiceCatalog(setServices);
    return () => {
      u1();
      u2();
    };
  }, []);

  // Admin-only real-time Firestore listeners (attached strictly after verified admin auth)
  useEffect(() => {
    if (!adminChecked || !user || !isAdmin) {
      setLeads([]);
      setCompanies([]);
      setInquiries([]);
      setCampaigns([]);
      setAnalyses([]);
      setAudits([]);
      setInteractions([]);
      setEmails([]);
      setWhatsappLogs([]);
      setFollowUps([]);
      setNotifications([]);
      setSearchJobs([]);
      return;
    }

    const unsubs = [
      subscribeCollection<Omit<Lead, 'id'>>('leads', setLeads),
      subscribeCollection<Omit<Company, 'id'>>('companies', setCompanies),
      subscribeCollection<Omit<Inquiry, 'id'>>('inquiries', setInquiries),
      subscribeCollection<Omit<Campaign, 'id'>>('campaigns', setCampaigns),
      subscribeCollection<Omit<LeadAnalysis, 'id'>>('lead_analyses', setAnalyses),
      subscribeCollection<Omit<WebsiteAuditRecord, 'id'>>('website_audits', setAudits),
      subscribeCollection<Omit<Interaction, 'id'>>('interactions', setInteractions),
      subscribeCollection<Omit<EmailMessageRecord, 'id'>>('email_messages', setEmails),
      subscribeCollection<Omit<WhatsappConversationRecord, 'id'>>('whatsapp_conversations', setWhatsappLogs),
      subscribeCollection<Omit<FollowUpRecord, 'id'>>('follow_ups', setFollowUps),
      subscribeCollection<Omit<NotificationRecord, 'id'>>('notifications', setNotifications),
      subscribeCollection<Omit<SearchJobRecord, 'id'>>('search_jobs', setSearchJobs),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [adminChecked, user, isAdmin]);

  const unreadNotifications = notifications.filter((n) => !n.read).length;
  const pendingInquiries = inquiries.filter((i) => i.status === 'Nouvelle demande').length;

  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      {/* Public Inbound Portal */}
      <Route path="/public" element={<PublicLayout settings={settings} />}>
        <Route index element={<PublicHomePage settings={settings} services={services} />} />
        <Route path="services" element={<PublicServicesPage services={services} />} />
        <Route path="solutions" element={<PublicSolutionsPage />} />
        <Route path="about" element={<PublicAboutPage settings={settings} />} />
        <Route path="projects" element={<PublicProjectsPage />} />
        <Route path="request-project" element={<RequestProjectPage settings={settings} />} />
        <Route path="contact" element={<PublicContactPage settings={settings} />} />
        <Route path="privacy" element={<PublicPrivacyPage settings={settings} />} />
        <Route path="thank-you" element={<PublicThankYouPage settings={settings} />} />
      </Route>

      {/* Protected Admin Space */}
      <Route
        element={
          <ProtectedAdminGate>
            <AdminLayout
              unreadNotifications={unreadNotifications}
              pendingInquiries={pendingInquiries}
              demoMode={demoMode}
              onToggleDemoMode={() => setDemoMode((d) => !d)}
            />
          </ProtectedAdminGate>
        }
      >
        <Route
          path="/dashboard"
          element={
            <DashboardPage
              leads={leads}
              companies={companies}
              inquiries={inquiries}
              emails={emails}
              whatsappLogs={whatsappLogs}
              campaigns={campaigns}
              demoMode={demoMode}
            />
          }
        />
        <Route
          path="/hunter"
          element={<HunterPage initialTab="search" services={services} searchJobs={searchJobs} />}
        />
        <Route
          path="/hunter/results"
          element={<HunterPage initialTab="results" services={services} searchJobs={searchJobs} />}
        />
        <Route
          path="/hunter/history"
          element={<HunterPage initialTab="history" services={services} searchJobs={searchJobs} />}
        />
        <Route path="/leads" element={<LeadsPage leads={leads} services={services} demoMode={demoMode} />} />
        <Route path="/crm" element={<LeadsPage leads={leads} services={services} demoMode={demoMode} />} />
        <Route
          path="/leads/:id"
          element={
            <LeadDetailPage
              leads={leads}
              analyses={analyses}
              audits={audits}
              interactions={interactions}
              emails={emails}
              whatsappLogs={whatsappLogs}
              followUps={followUps}
              services={services}
              settings={settings}
            />
          }
        />
        <Route path="/companies" element={<CompaniesPage companies={companies} demoMode={demoMode} />} />
        <Route path="/kanban" element={<KanbanPage leads={leads} demoMode={demoMode} />} />
        <Route path="/campaigns" element={<CampaignsPage campaigns={campaigns} services={services} />} />
        <Route path="/campaigns/:id" element={<CampaignsPage campaigns={campaigns} services={services} />} />
        <Route
          path="/inquiries"
          element={<InquiriesPage inquiries={inquiries} services={services} settings={settings} />}
        />
        <Route
          path="/inquiries/:id"
          element={<InquiriesPage inquiries={inquiries} services={services} settings={settings} />}
        />
        <Route
          path="/assistant"
          element={<AssistantPage leads={leads} inquiries={inquiries} services={services} />}
        />
        <Route
          path="/messages"
          element={
            <MessagesPage leads={leads} emails={emails} whatsappLogs={whatsappLogs} settings={settings} />
          }
        />
        <Route
          path="/notifications"
          element={
            <NotificationsPage notifications={notifications} followUps={followUps} inquiries={inquiries} />
          }
        />
        <Route
          path="/analytics"
          element={
            <AnalyticsPage
              leads={leads}
              inquiries={inquiries}
              emails={emails}
              whatsappLogs={whatsappLogs}
              campaigns={campaigns}
              demoMode={demoMode}
            />
          }
        />
        <Route path="/integrations" element={<IntegrationsPage />} />
        <Route path="/settings" element={<SettingsPage initialTab="profile" settings={settings} services={services} />} />
        <Route
          path="/settings/profile"
          element={<SettingsPage initialTab="profile" settings={settings} services={services} />}
        />
        <Route
          path="/settings/services"
          element={<SettingsPage initialTab="services" settings={settings} services={services} />}
        />
        <Route
          path="/settings/security"
          element={<SettingsPage initialTab="security" settings={settings} services={services} />}
        />
        <Route
          path="/settings/api"
          element={<SettingsPage initialTab="api" settings={settings} services={services} />}
        />
      </Route>

      <Route path="*" element={<Navigate to="/public" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeLangProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ThemeLangProvider>
    </ErrorBoundary>
  );
}
