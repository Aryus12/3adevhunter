export type LeadStatus =
  | 'Nouveau'
  | 'À analyser'
  | 'Qualifié'
  | 'À contacter'
  | 'Contacté'
  | 'Réponse reçue'
  | 'Discussion en cours'
  | 'Devis envoyé'
  | 'Négociation'
  | 'Client gagné'
  | 'Perdu'
  | 'À relancer';

export type InquiryStatus =
  | 'Nouvelle demande'
  | 'En analyse'
  | 'Besoin clarifié'
  | 'Contacté'
  | 'Devis à préparer'
  | 'Devis envoyé'
  | 'Négociation'
  | 'Acceptée'
  | 'Refusée'
  | 'Terminée';

export interface ServiceItem {
  id: string;
  name: string;
  nameEn?: string;
  category?: string;
  description?: string;
  active: boolean;
  sortOrder: number;
  updatedAt?: unknown;
}

export interface ScoreBreakdown {
  buyingIntent: number; // max 30
  serviceMatch: number; // max 25
  recentSignal: number; // max 15
  budgetOrProject: number; // max 10
  verifiableContacts: number; // max 10
  sourceReliability: number; // max 10
}

export interface Lead {
  id: string;
  companyId?: string;
  companyName: string;
  country: string;
  continent?: string;
  city?: string;
  sector?: string;
  website?: string;
  description?: string;
  email?: string;
  phone?: string;
  whatsapp?: string;
  source?: string;
  originalUrl?: string;
  publishedDate?: string;
  identifiedNeed?: string;
  recommendedService?: string;
  opportunityType?: string;
  buyingIntentLevel?: 'confirmé' | 'probable' | 'potentiel';
  score: number;
  confidenceLevel?: number;
  sourceReliability?: number;
  estimatedValue?: number;
  status: LeadStatus;
  notes?: string;
  nextFollowUp?: string;
  archived?: boolean;
  isDemo?: boolean;
  tags?: string[];
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Company {
  id: string;
  name: string;
  country: string;
  continent?: string;
  city?: string;
  sector?: string;
  website?: string;
  description?: string;
  source?: string;
  sourceUrl?: string;
  isDemo?: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeadAnalysis {
  id: string;
  leadId: string;
  summary: string;
  explicitNeed?: string;
  probableNeed?: string;
  observableIssues?: string[];
  recommendedService: string;
  salesArgument?: string;
  valueProposition?: string;
  personalizedEmailDraft?: string;
  personalizedWhatsappDraft?: string;
  recommendedChannel?: string;
  nextAction?: string;
  evidence?: string[];
  confidence?: number;
  scoreBreakdown?: ScoreBreakdown;
  totalScore: number;
  createdAt?: unknown;
}

export interface Inquiry {
  id: string;
  referenceCode: string;
  lastName: string;
  firstName: string;
  company?: string;
  country: string;
  city?: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  sector?: string;
  serviceType: string;
  description: string;
  estimatedBudget?: string;
  desiredTimeline?: string;
  consentAccepted: boolean;
  aiSummary?: string;
  aiProposal?: string;
  convertedLeadId?: string;
  status: InquiryStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Campaign {
  id: string;
  name: string;
  description?: string;
  country: string;
  continent?: string;
  sector?: string;
  needType?: string;
  sources?: string[];
  language?: string;
  frequency?: 'manuel' | 'quotidien' | 'hebdomadaire';
  resultLimit?: number;
  status: 'brouillon' | 'active' | 'en pause' | 'terminée';
  resultsCount?: number;
  qualifiedCount?: number;
  avgScore?: number;
  lastRunAt?: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Interaction {
  id: string;
  leadId: string;
  channel: 'email' | 'whatsapp' | 'phone' | 'meeting' | 'note' | 'ai';
  direction: 'outbound' | 'inbound' | 'internal';
  summary: string;
  outcome?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface EmailMessageRecord {
  id: string;
  leadId?: string;
  toEmail: string;
  fromEmail?: string;
  subject: string;
  body: string;
  templateType?: string;
  provider?: string;
  providerMessageId?: string;
  status: 'brouillon' | 'envoyé' | 'échoué' | 'répondu';
  errorMessage?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface WhatsappConversationRecord {
  id: string;
  leadId?: string;
  phoneNumber: string;
  normalizedE164?: string;
  messageText: string;
  waMeUrl?: string;
  mode: 'wa_me' | 'cloud_api';
  status: 'préparé' | 'lien_ouvert' | 'envoyé_api' | 'réponse_reçue' | 'échoué';
  outcome?: string;
  openedAt?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface FollowUpRecord {
  id: string;
  leadId: string;
  companyName?: string;
  dueDate: string;
  channel: 'email' | 'whatsapp' | 'phone' | 'meeting';
  note?: string;
  completed: boolean;
  createdBy: string;
  createdAt?: unknown;
}

export interface NotificationRecord {
  id: string;
  type:
    | 'new_lead'
    | 'priority_lead'
    | 'new_inquiry'
    | 'email_reply'
    | 'whatsapp_message'
    | 'new_opportunity'
    | 'ai_complete'
    | 'follow_up_due'
    | 'api_error'
    | 'search_failed'
    | 'client_won';
  title: string;
  message: string;
  relatedId?: string;
  read: boolean;
  createdAt?: unknown;
}

export interface WebsiteAuditRecord {
  id: string;
  leadId: string;
  url: string;
  reachable: boolean;
  https: boolean;
  httpStatus?: number;
  responseTimeMs?: number;
  title?: string;
  hasMetaDescription?: boolean;
  hasViewportMeta?: boolean;
  hasContactForm?: boolean;
  hasEcommerceSignals?: boolean;
  hasBookingSignals?: boolean;
  createdAt?: unknown;
}

export interface SearchJobRecord {
  id: string;
  query: string;
  country?: string;
  continent?: string;
  city?: string;
  sector?: string;
  service?: string;
  opportunityType?: string;
  intentMode?: 'active_intent' | 'discovery' | 'hybrid';
  language?: string;
  maxResults?: number;
  sourcesUsed?: string[];
  resultsCount?: number;
  status: 'en cours' | 'terminé' | 'partiel' | 'échoué';
  errorMessage?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface PlatformSettings {
  companyName: string;
  slogan: string;
  publicDomain: string;
  contactEmail: string;
  whatsappDisplay: string;
  whatsappCountryCode: string;
  whatsappE164: string;
  defaultLanguage: 'fr' | 'en';
  themeMode: 'dark' | 'light';
  targetCountries: string[];
  dailySearchQuota: number;
  dailyAiQuota: number;
  updatedAt?: unknown;
}

export interface DiscoveredOpportunity {
  companyName: string;
  country: string;
  continent: string;
  city: string;
  sector: string;
  website: string;
  email: string;
  phone: string;
  whatsapp: string;
  source: string;
  originalUrl: string;
  publishedDate: string;
  description: string;
  identifiedNeed: string;
  recommendedService: string;
  opportunityType: string;
  buyingIntentLevel: 'confirmé' | 'probable' | 'potentiel';
  score: number;
  confidenceLevel: number;
  sourceReliability: number;
  scoreBreakdown: ScoreBreakdown;
}
