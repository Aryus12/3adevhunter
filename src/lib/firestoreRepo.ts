import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BRAND, getContinentForCountry, INITIAL_SERVICES } from '../shared/constants';
import type {
  Campaign,
  Company,
  DiscoveredOpportunity,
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
} from '../shared/types';
import { db, handleFirestoreError, OperationType } from './firebase';

export function formatFirestoreDate(val: unknown): string {
  if (!val) return '—';
  if (val instanceof Timestamp) {
    return val.toDate().toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    const secs = (val as { seconds: number }).seconds;
    return new Date(secs * 1000).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  if (typeof val === 'string') {
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? val : d.toLocaleDateString('fr-FR');
  }
  return '—';
}

export function toMillis(val: unknown): number {
  if (!val) return 0;
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return (val as { seconds: number }).seconds * 1000;
  }
  if (typeof val === 'string') {
    const t = Date.parse(val);
    return Number.isNaN(t) ? 0 : t;
  }
  return 0;
}

// Seed initial catalog & default public profile when admin logs in for the first time
export async function ensureInitialPlatformData(): Promise<void> {
  try {
    const catalogSnap = await getDocs(query(collection(db, 'service_catalog'), limit(1)));
    if (catalogSnap.empty) {
      const batch = writeBatch(db);
      for (const srv of INITIAL_SERVICES) {
        const ref = doc(db, 'service_catalog', srv.id);
        batch.set(ref, {
          name: srv.name,
          nameEn: srv.nameEn,
          category: srv.category,
          description: srv.description,
          active: srv.active,
          sortOrder: srv.sortOrder,
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
    }

    const publicProfileRef = doc(db, 'settings', 'public_profile');
    const publicProfileSnap = await getDoc(publicProfileRef);
    if (!publicProfileSnap.exists()) {
      await setDoc(publicProfileRef, {
        companyName: BRAND.company,
        slogan: BRAND.slogan,
        publicDomain: BRAND.defaultPublicDomain,
        contactEmail: BRAND.defaultEmail,
        whatsappDisplay: BRAND.defaultWhatsappDisplay,
        whatsappCountryCode: BRAND.defaultWhatsappCountryCode,
        whatsappE164: BRAND.defaultWhatsappE164,
        defaultLanguage: 'fr',
        themeMode: 'dark',
        targetCountries: ['Bénin', 'Côte d’Ivoire', 'Sénégal', 'France', 'Canada', 'Belgique', 'Suisse', 'Maroc'],
        dailySearchQuota: 50,
        dailyAiQuota: 200,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'service_catalog/settings');
  }
}

export function subscribePublicProfile(cb: (settings: PlatformSettings) => void): () => void {
  const ref = doc(db, 'settings', 'public_profile');
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        cb(snap.data() as PlatformSettings);
      } else {
        cb({
          companyName: BRAND.company,
          slogan: BRAND.slogan,
          publicDomain: BRAND.defaultPublicDomain,
          contactEmail: BRAND.defaultEmail,
          whatsappDisplay: BRAND.defaultWhatsappDisplay,
          whatsappCountryCode: BRAND.defaultWhatsappCountryCode,
          whatsappE164: BRAND.defaultWhatsappE164,
          defaultLanguage: 'fr',
          themeMode: 'dark',
          targetCountries: [],
          dailySearchQuota: 50,
          dailyAiQuota: 200,
        });
      }
    },
    (err) => {
      console.warn('Public profile fallback:', err.message);
      cb({
        companyName: BRAND.company,
        slogan: BRAND.slogan,
        publicDomain: BRAND.defaultPublicDomain,
        contactEmail: BRAND.defaultEmail,
        whatsappDisplay: BRAND.defaultWhatsappDisplay,
        whatsappCountryCode: BRAND.defaultWhatsappCountryCode,
        whatsappE164: BRAND.defaultWhatsappE164,
        defaultLanguage: 'fr',
        themeMode: 'dark',
        targetCountries: [],
        dailySearchQuota: 50,
        dailyAiQuota: 200,
      });
    }
  );
}

export function subscribeServiceCatalog(cb: (services: ServiceItem[]) => void): () => void {
  const q = query(collection(db, 'service_catalog'), orderBy('sortOrder', 'asc'));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        cb(INITIAL_SERVICES);
        return;
      }
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceItem, 'id'>) })));
    },
    () => {
      cb(INITIAL_SERVICES);
    }
  );
}

export function subscribeCollection<T>(
  colName: string,
  cb: (items: (T & { id: string })[]) => void,
  orderField = 'createdAt'
): () => void {
  const q = query(collection(db, colName), orderBy(orderField, 'desc'), limit(250));
  return onSnapshot(
    q,
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, colName)
  );
}

export async function saveSettings(data: Omit<PlatformSettings, 'updatedAt'>): Promise<void> {
  try {
    await setDoc(doc(db, 'settings', 'public_profile'), {
      companyName: (data.companyName || BRAND.company).slice(0, 160),
      slogan: (data.slogan || BRAND.slogan).slice(0, 300),
      publicDomain: (data.publicDomain || BRAND.defaultPublicDomain).slice(0, 200),
      contactEmail: (data.contactEmail || BRAND.defaultEmail).slice(0, 200),
      whatsappDisplay: (data.whatsappDisplay && data.whatsappDisplay.length >= 4 ? data.whatsappDisplay : BRAND.defaultWhatsappDisplay).slice(0, 40),
      whatsappCountryCode: (data.whatsappCountryCode || BRAND.defaultWhatsappCountryCode).slice(0, 10),
      whatsappE164: (data.whatsappE164 || BRAND.defaultWhatsappE164).slice(0, 40),
      defaultLanguage: data.defaultLanguage === 'en' ? 'en' : 'fr',
      themeMode: data.themeMode === 'light' ? 'light' : 'dark',
      targetCountries: Array.isArray(data.targetCountries) ? data.targetCountries.slice(0, 250) : [],
      dailySearchQuota: Number(data.dailySearchQuota) || 50,
      dailyAiQuota: Number(data.dailyAiQuota) || 200,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'settings/public_profile');
  }
}

export async function createNotification(
  payload: Omit<NotificationRecord, 'id' | 'read' | 'createdAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'notifications'), {
      type: payload.type,
      title: (payload.title || 'Notification').slice(0, 200),
      message: (payload.message || '—').slice(0, 1000),
      relatedId: (payload.relatedId || '').slice(0, 128),
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'notifications');
  }
}

export async function logAudit(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  targetCollection?: string;
  targetId?: string;
  details?: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'audit_logs'), {
      actorUid: params.actorUid,
      actorEmail: (params.actorEmail || '').slice(0, 200),
      action: (params.action || 'action').slice(0, 120),
      targetCollection: (params.targetCollection || '').slice(0, 80),
      targetId: (params.targetId || '').slice(0, 128),
      details: (params.details || '').slice(0, 1000),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'audit_logs');
  }
}

// Duplicate-safe lead + company persistence
export async function saveDiscoveredOpportunities(params: {
  opportunities: DiscoveredOpportunity[];
  uid: string;
  campaignId?: string;
  isDemo?: boolean;
}): Promise<{ createdCount: number; skippedDuplicates: number; leadIds: string[] }> {
  try {
    const existingSnap = await getDocs(collection(db, 'leads'));
    const existingKeys = new Set<string>();
    for (const d of existingSnap.docs) {
      const data = d.data() as Lead;
      existingKeys.add(
        `${(data.companyName || '').toLowerCase().trim()}|${(data.originalUrl || data.website || '').toLowerCase().trim()}`
      );
      if (data.companyName) {
        existingKeys.add(`${data.companyName.toLowerCase().trim()}|${(data.country || '').toLowerCase().trim()}`);
      }
    }

    let createdCount = 0;
    let skippedDuplicates = 0;
    const leadIds: string[] = [];

    for (const opp of params.opportunities) {
      const key1 = `${opp.companyName.toLowerCase().trim()}|${(opp.originalUrl || opp.website || '').toLowerCase().trim()}`;
      const key2 = `${opp.companyName.toLowerCase().trim()}|${(opp.country || '').toLowerCase().trim()}`;
      if (existingKeys.has(key1) || existingKeys.has(key2)) {
        skippedDuplicates += 1;
        continue;
      }
      existingKeys.add(key1);
      existingKeys.add(key2);

      // Create Company
      const companyRef = await addDoc(collection(db, 'companies'), {
        name: (opp.companyName || 'Entreprise').slice(0, 200),
        country: (opp.country || 'International').slice(0, 100),
        continent: (opp.continent || getContinentForCountry(opp.country || '')).slice(0, 80),
        city: (opp.city || '').slice(0, 100),
        sector: (opp.sector || 'Services').slice(0, 120),
        website: (opp.website || '').slice(0, 500),
        description: (opp.description || '').slice(0, 3000),
        source: (opp.source || 'Hunter Engine').slice(0, 120),
        sourceUrl: (opp.originalUrl || '').slice(0, 1000),
        isDemo: Boolean(params.isDemo),
        createdBy: params.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const clampedScore = Math.max(0, Math.min(100, Math.round(Number(opp.score) || 0)));
      const initialStatus: Lead['status'] =
        clampedScore >= 80 ? 'Qualifié' : clampedScore >= 60 ? 'À analyser' : 'Nouveau';

      const leadRef = await addDoc(collection(db, 'leads'), {
        companyId: companyRef.id,
        companyName: (opp.companyName || 'Entreprise').slice(0, 200),
        country: (opp.country || 'International').slice(0, 100),
        continent: (opp.continent || getContinentForCountry(opp.country || '')).slice(0, 80),
        city: (opp.city || '').slice(0, 100),
        sector: (opp.sector || 'Services').slice(0, 120),
        website: (opp.website || '').slice(0, 500),
        description: (opp.description || '').slice(0, 4000),
        email: (opp.email || '').slice(0, 200),
        phone: (opp.phone || '').slice(0, 40),
        whatsapp: (opp.whatsapp || '').slice(0, 40),
        source: (opp.source || 'Hunter Engine').slice(0, 120),
        originalUrl: (opp.originalUrl || '').slice(0, 1000),
        publishedDate: (opp.publishedDate || '').slice(0, 64),
        identifiedNeed: (opp.identifiedNeed || '').slice(0, 1000),
        recommendedService: (opp.recommendedService || '').slice(0, 200),
        opportunityType: (opp.opportunityType || '').slice(0, 120),
        buyingIntentLevel:
          opp.buyingIntentLevel === 'confirmé' || opp.buyingIntentLevel === 'probable'
            ? opp.buyingIntentLevel
            : 'potentiel',
        score: clampedScore,
        confidenceLevel: Math.max(0, Math.min(100, Number(opp.confidenceLevel) || 70)),
        sourceReliability: Math.max(0, Math.min(100, Number(opp.sourceReliability) || 75)),
        estimatedValue: 0,
        status: initialStatus,
        notes: '',
        nextFollowUp: '',
        archived: false,
        isDemo: Boolean(params.isDemo),
        tags: params.isDemo ? ['DEMO'] : [opp.buyingIntentLevel || 'potentiel'],
        createdBy: params.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (opp.originalUrl) {
        await addDoc(collection(db, 'lead_sources'), {
          leadId: leadRef.id,
          connector: opp.source || 'Hunter Engine',
          url: opp.originalUrl,
          title: opp.companyName,
          snippet: opp.identifiedNeed || opp.description.slice(0, 500),
          publishedAt: opp.publishedDate || '',
          createdAt: serverTimestamp(),
        });
      }

      if (params.campaignId) {
        await addDoc(collection(db, 'campaign_results'), {
          campaignId: params.campaignId,
          leadId: leadRef.id,
          companyName: opp.companyName,
          score: opp.score,
          sourceUrl: opp.originalUrl || '',
          createdAt: serverTimestamp(),
        });
      }

      if (opp.score >= 80 && !params.isDemo) {
        await createNotification({
          type: 'priority_lead',
          title: `Prospect prioritaire (${opp.score}/100)`,
          message: `${opp.companyName} (${opp.country}) — ${opp.recommendedService}`,
          relatedId: leadRef.id,
        });
      }

      leadIds.push(leadRef.id);
      createdCount += 1;
    }

    return { createdCount, skippedDuplicates, leadIds };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'leads');
  }
}

export async function createManualLead(
  data: Omit<Lead, 'id' | 'createdAt' | 'updatedAt'>,
  uid: string
): Promise<string> {
  try {
    const companyRef = await addDoc(collection(db, 'companies'), {
      name: (data.companyName || 'Entreprise').slice(0, 200),
      country: (data.country || 'International').slice(0, 100),
      continent: (data.continent || getContinentForCountry(data.country || '')).slice(0, 80),
      city: (data.city || '').slice(0, 100),
      sector: (data.sector || '').slice(0, 120),
      website: (data.website || '').slice(0, 500),
      description: (data.description || '').slice(0, 3000),
      source: (data.source || 'Ajout manuel').slice(0, 120),
      sourceUrl: (data.originalUrl || '').slice(0, 1000),
      isDemo: Boolean(data.isDemo),
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    const leadRef = await addDoc(collection(db, 'leads'), {
      companyId: companyRef.id,
      companyName: (data.companyName || 'Entreprise').slice(0, 200),
      country: (data.country || 'International').slice(0, 100),
      continent: (data.continent || getContinentForCountry(data.country || '')).slice(0, 80),
      city: (data.city || '').slice(0, 100),
      sector: (data.sector || '').slice(0, 120),
      website: (data.website || '').slice(0, 500),
      description: (data.description || '').slice(0, 4000),
      email: (data.email || '').slice(0, 200),
      phone: (data.phone || '').slice(0, 40),
      whatsapp: (data.whatsapp || '').slice(0, 40),
      source: (data.source || 'Ajout manuel').slice(0, 120),
      originalUrl: (data.originalUrl || '').slice(0, 1000),
      publishedDate: (data.publishedDate || '').slice(0, 64),
      identifiedNeed: (data.identifiedNeed || '').slice(0, 1000),
      recommendedService: (data.recommendedService || '').slice(0, 200),
      opportunityType: (data.opportunityType || '').slice(0, 120),
      buyingIntentLevel: data.buyingIntentLevel || 'probable',
      score: Math.max(0, Math.min(100, Math.round(Number(data.score) || 0))),
      confidenceLevel: Math.max(0, Math.min(100, Number(data.confidenceLevel) || 80)),
      sourceReliability: Math.max(0, Math.min(100, Number(data.sourceReliability) || 90)),
      estimatedValue: Number(data.estimatedValue) || 0,
      status: data.status || 'À analyser',
      notes: (data.notes || '').slice(0, 5000),
      nextFollowUp: (data.nextFollowUp || '').slice(0, 64),
      archived: false,
      isDemo: Boolean(data.isDemo),
      tags: Array.isArray(data.tags) ? data.tags.map(String).slice(0, 15) : [],
      createdBy: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return leadRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'leads');
  }
}

export async function updateLead(leadId: string, patch: Partial<Lead>): Promise<void> {
  try {
    const cleanPatch: Record<string, unknown> = {};
    const entries = Object.entries(patch);
    for (const [k, v] of entries) {
      if (k === 'id' || k === 'createdBy' || k === 'createdAt' || v === undefined) continue;
      cleanPatch[k] = v;
    }
    if (typeof cleanPatch.score === 'number') {
      cleanPatch.score = Math.max(0, Math.min(100, Math.round(cleanPatch.score)));
    }
    if (typeof cleanPatch.notes === 'string') {
      cleanPatch.notes = cleanPatch.notes.slice(0, 5000);
    }
    await updateDoc(doc(db, 'leads', leadId), {
      ...cleanPatch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `leads/${leadId}`);
  }
}

export async function deleteLead(leadId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'leads', leadId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `leads/${leadId}`);
  }
}

export async function saveLeadAnalysis(
  leadId: string,
  analysis: Omit<LeadAnalysis, 'id' | 'leadId' | 'createdAt'>
): Promise<string> {
  try {
    const totalScore = Math.max(0, Math.min(100, Math.round(Number(analysis.totalScore) || 0)));
    const recommendedService = (analysis.recommendedService || 'Solutions numériques sur mesure').slice(0, 200);
    const observableIssues = Array.isArray(analysis.observableIssues)
      ? analysis.observableIssues.map(String).filter(Boolean).slice(0, 20)
      : [];
    const evidence = Array.isArray(analysis.evidence)
      ? analysis.evidence.map(String).filter(Boolean).slice(0, 20)
      : [];

    const ref = await addDoc(collection(db, 'lead_analyses'), {
      leadId,
      summary: (analysis.summary || 'Analyse IA effectuée.').slice(0, 3000),
      explicitNeed: (analysis.explicitNeed || '').slice(0, 1500),
      probableNeed: (analysis.probableNeed || '').slice(0, 1500),
      observableIssues,
      recommendedService,
      salesArgument: (analysis.salesArgument || '').slice(0, 2000),
      valueProposition: (analysis.valueProposition || '').slice(0, 2000),
      personalizedEmailDraft: (analysis.personalizedEmailDraft || '').slice(0, 4000),
      personalizedWhatsappDraft: (analysis.personalizedWhatsappDraft || '').slice(0, 2000),
      recommendedChannel: (analysis.recommendedChannel || 'E-mail').slice(0, 60),
      nextAction: (analysis.nextAction || '').slice(0, 500),
      evidence,
      confidence: Math.max(0, Math.min(100, Number(analysis.confidence) || 75)),
      scoreBreakdown: analysis.scoreBreakdown || {},
      totalScore,
      createdAt: serverTimestamp(),
    });

    await updateLead(leadId, {
      score: totalScore,
      confidenceLevel: Math.max(0, Math.min(100, Number(analysis.confidence) || 75)),
      recommendedService,
      identifiedNeed: (analysis.explicitNeed || analysis.probableNeed || '').slice(0, 1000),
      status: totalScore >= 60 ? 'Qualifié' : 'À analyser',
    });

    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'lead_analyses');
  }
}

export async function saveWebsiteAudit(
  leadId: string,
  audit: Omit<WebsiteAuditRecord, 'id' | 'leadId' | 'createdAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'website_audits'), {
      leadId,
      url: audit.url,
      reachable: audit.reachable,
      https: audit.https,
      httpStatus: audit.httpStatus ?? 0,
      responseTimeMs: audit.responseTimeMs ?? 0,
      title: (audit.title || '').slice(0, 300),
      hasMetaDescription: Boolean(audit.hasMetaDescription),
      hasViewportMeta: Boolean(audit.hasViewportMeta),
      hasContactForm: Boolean(audit.hasContactForm),
      hasEcommerceSignals: Boolean(audit.hasEcommerceSignals),
      hasBookingSignals: Boolean(audit.hasBookingSignals),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'website_audits');
  }
}

export async function addInteraction(
  data: Omit<Interaction, 'id' | 'createdAt'>
): Promise<void> {
  try {
    await addDoc(collection(db, 'interactions'), {
      ...data,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'interactions');
  }
}

export async function saveEmailMessage(
  data: Omit<EmailMessageRecord, 'id' | 'createdAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'email_messages'), {
      leadId: (data.leadId || '').slice(0, 128),
      toEmail: data.toEmail.slice(0, 200),
      fromEmail: (data.fromEmail || '').slice(0, 200),
      subject: (data.subject || 'Message').slice(0, 300),
      body: (data.body || '—').slice(0, 10000),
      templateType: (data.templateType || '').slice(0, 100),
      provider: (data.provider || 'Resend').slice(0, 60),
      providerMessageId: (data.providerMessageId || '').slice(0, 200),
      status: data.status,
      errorMessage: (data.errorMessage || '').slice(0, 500),
      createdBy: data.createdBy,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'email_messages');
  }
}

export async function saveWhatsappConversation(
  data: Omit<WhatsappConversationRecord, 'id' | 'createdAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'whatsapp_conversations'), {
      leadId: (data.leadId || '').slice(0, 128),
      phoneNumber: data.phoneNumber.slice(0, 40),
      normalizedE164: (data.normalizedE164 || '').slice(0, 40),
      messageText: (data.messageText || '—').slice(0, 4000),
      waMeUrl: (data.waMeUrl || '').slice(0, 5000),
      mode: data.mode,
      status: data.status,
      outcome: (data.outcome || '').slice(0, 300),
      openedAt: (data.openedAt || '').slice(0, 64),
      createdBy: data.createdBy,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'whatsapp_conversations');
  }
}

export async function updateWhatsappStatus(
  conversationId: string,
  patch: Partial<Pick<WhatsappConversationRecord, 'status' | 'outcome' | 'openedAt'>>
): Promise<void> {
  try {
    const clean: Record<string, unknown> = {};
    if (patch.status) clean.status = patch.status;
    if (patch.outcome !== undefined) clean.outcome = patch.outcome.slice(0, 300);
    if (patch.openedAt !== undefined) clean.openedAt = patch.openedAt.slice(0, 64);
    await updateDoc(doc(db, 'whatsapp_conversations', conversationId), clean);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `whatsapp_conversations/${conversationId}`);
  }
}

export async function createFollowUp(data: Omit<FollowUpRecord, 'id' | 'createdAt'>): Promise<void> {
  try {
    await addDoc(collection(db, 'follow_ups'), {
      ...data,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'follow_ups');
  }
}

export async function toggleFollowUp(id: string, completed: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'follow_ups', id), { completed });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `follow_ups/${id}`);
  }
}

// Public Inbound Inquiry Submission (write-only for unauthenticated users)
export async function submitPublicInquiry(params: {
  referenceCode: string;
  lastName: string;
  firstName: string;
  company: string;
  country: string;
  city: string;
  email: string;
  phone: string;
  whatsapp: string;
  sector: string;
  serviceType: string;
  description: string;
  estimatedBudget: string;
  desiredTimeline: string;
  consentAccepted: true;
  attachments: Array<{ fileName: string; mimeType: string; sizeBytes: number }>;
}): Promise<string> {
  try {
    const inqRef = await addDoc(collection(db, 'inquiries'), {
      referenceCode: params.referenceCode,
      lastName: params.lastName,
      firstName: params.firstName,
      company: params.company,
      country: params.country,
      city: params.city,
      email: params.email,
      phone: params.phone,
      whatsapp: params.whatsapp,
      sector: params.sector,
      serviceType: params.serviceType,
      description: params.description,
      estimatedBudget: params.estimatedBudget,
      desiredTimeline: params.desiredTimeline,
      consentAccepted: true,
      status: 'Nouvelle demande',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    for (const att of params.attachments) {
      await addDoc(collection(db, 'inquiry_attachments'), {
        inquiryId: inqRef.id,
        fileName: att.fileName,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        storageUrl: '',
        createdAt: serverTimestamp(),
      });
    }

    await addDoc(collection(db, 'consents'), {
      email: params.email,
      purpose: 'Traitement de demande de devis / projet 3ADev Innovation',
      accepted: true,
      sourcePath: '/public/request-project',
      createdAt: serverTimestamp(),
    });

    return inqRef.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'inquiries');
  }
}

export async function submitSuppressionRequest(params: {
  email: string;
  requestType: 'unsubscribe' | 'delete_data';
  reason: string;
}): Promise<void> {
  try {
    await addDoc(collection(db, 'suppression_requests'), {
      email: params.email,
      requestType: params.requestType,
      reason: params.reason,
      processed: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'suppression_requests');
  }
}

export async function updateInquiry(id: string, patch: Partial<Inquiry>): Promise<void> {
  try {
    await updateDoc(doc(db, 'inquiries', id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inquiries/${id}`);
  }
}

export async function createSearchJob(
  data: Omit<SearchJobRecord, 'id' | 'createdAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'search_jobs'), {
      ...data,
      createdAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'search_jobs');
  }
}

export async function updateSearchJob(
  jobId: string,
  patch: Partial<Pick<SearchJobRecord, 'sourcesUsed' | 'resultsCount' | 'status' | 'errorMessage'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'search_jobs', jobId), patch);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `search_jobs/${jobId}`);
  }
}

export async function saveSearchLogs(
  jobId: string,
  logs: Array<{ connector: string; status: 'ok' | 'config_required' | 'error'; count: number; message: string }>
): Promise<void> {
  try {
    for (const log of logs) {
      await addDoc(collection(db, 'search_logs'), {
        jobId,
        connector: log.connector,
        status: log.status,
        count: log.count,
        message: log.message.slice(0, 500),
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'search_logs');
  }
}

export async function createCampaign(
  data: Omit<Campaign, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, 'campaigns'), {
      ...data,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return ref.id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, 'campaigns');
  }
}

export async function updateCampaign(id: string, patch: Partial<Campaign>): Promise<void> {
  try {
    const clean = { ...patch };
    delete clean.id;
    delete clean.createdBy;
    delete clean.createdAt;
    await updateDoc(doc(db, 'campaigns', id), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `campaigns/${id}`);
  }
}

export async function deleteCampaign(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'campaigns', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `campaigns/${id}`);
  }
}

export async function saveServiceItem(id: string, data: Omit<ServiceItem, 'id'>): Promise<void> {
  try {
    await setDoc(doc(db, 'service_catalog', id), {
      name: data.name,
      nameEn: data.nameEn || '',
      category: data.category || 'Sur mesure',
      description: data.description || '',
      active: Boolean(data.active),
      sortOrder: Number(data.sortOrder) || 99,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `service_catalog/${id}`);
  }
}

export async function deleteServiceItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'service_catalog', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `service_catalog/${id}`);
  }
}

export async function seedIsolatedDemoRecords(uid: string): Promise<number> {
  try {
    const existingDemo = await getDocs(query(collection(db, 'leads'), where('isDemo', '==', true)));
    if (!existingDemo.empty) return 0;

    const demoProspects: DiscoveredOpportunity[] = [
      {
        companyName: '[DEMO] Clinique Horizon Santé',
        country: 'Sénégal',
        continent: 'Afrique',
        city: 'Dakar',
        sector: 'Santé & Cliniques',
        website: 'https://demo-clinique-horizon.example',
        email: 'contact@demo-clinique.example',
        phone: '+221770000001',
        whatsapp: '+221770000001',
        source: 'DEMO Environment',
        originalUrl: 'https://demo-clinique-horizon.example/demande',
        publishedDate: '2026-12-01',
        description: 'Fiche DEMO isolée : recherche d’un portail de prise de rendez-vous médicaux en ligne.',
        identifiedNeed: 'Système de réservation de rendez-vous et dossier patient léger.',
        recommendedService: 'Systèmes de réservation',
        opportunityType: 'Demande active de prestataire',
        buyingIntentLevel: 'confirmé',
        score: 88,
        confidenceLevel: 90,
        sourceReliability: 85,
        scoreBreakdown: {
          buyingIntent: 28,
          serviceMatch: 24,
          recentSignal: 14,
          budgetOrProject: 8,
          verifiableContacts: 7,
          sourceReliability: 7,
        },
      },
      {
        companyName: '[DEMO] Immobilier Atlantique Bénin',
        country: 'Bénin',
        continent: 'Afrique',
        city: 'Cotonou',
        sector: 'Immobilier & Construction',
        website: '',
        email: 'direction@demo-immo-benin.example',
        phone: '+2290140000000',
        whatsapp: '+2290140000000',
        source: 'DEMO Environment',
        originalUrl: 'https://demo-immo-benin.example',
        publishedDate: '2026-11-28',
        description: 'Fiche DEMO isolée : agence immobilière sans plateforme web ni CRM de suivi des mandats.',
        identifiedNeed: 'Site web immobilier avec catalogue filtrable et CRM sur mesure.',
        recommendedService: 'CRM sur mesure',
        opportunityType: 'Entreprise sans site web',
        buyingIntentLevel: 'probable',
        score: 74,
        confidenceLevel: 80,
        sourceReliability: 80,
        scoreBreakdown: {
          buyingIntent: 18,
          serviceMatch: 22,
          recentSignal: 10,
          budgetOrProject: 8,
          verifiableContacts: 8,
          sourceReliability: 8,
        },
      },
    ];

    const res = await saveDiscoveredOpportunities({
      opportunities: demoProspects,
      uid,
      isDemo: true,
    });
    return res.createdCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'leads');
  }
}

export async function clearIsolatedDemoRecords(): Promise<number> {
  try {
    let removed = 0;
    for (const colName of ['leads', 'companies']) {
      const snap = await getDocs(query(collection(db, colName), where('isDemo', '==', true)));
      for (const d of snap.docs) {
        await deleteDoc(doc(db, colName, d.id));
        if (colName === 'leads') removed += 1;
      }
    }
    return removed;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'leads');
  }
}

export async function markNotificationRead(id: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', id), { read: true });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
  }
}

export type { Company };
