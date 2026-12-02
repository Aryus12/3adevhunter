import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import {
  getConnectorStatuses,
  runMultiSourceHunterSearch,
  testConnector,
  type ConnectorKey,
} from './src/server/connectors.ts';
import { sendEmailViaResend } from './src/server/emailService.ts';
import {
  analyzeInquiryWithGemini,
  analyzeLeadWithGemini,
  generateOutreachDraft,
  interpretNaturalSearch,
  runSalesAssistantChat,
} from './src/server/geminiService.ts';
import { runNonIntrusiveWebsiteAudit } from './src/server/websiteAudit.ts';
import { sendWhatsAppCloudMessage } from './src/server/whatsappService.ts';
import { INITIAL_SERVICES, normalizePhoneToWhatsApp } from './src/shared/constants.ts';

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(firebaseConfigPath)
  ? (JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as { apiKey?: string; projectId?: string })
  : {};

interface VerifiedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  expiresAt: number;
}

const tokenCache = new Map<string, VerifiedUser>();
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateLimitMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}

async function verifyFirebaseAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentification requise (jeton manquant).' });
      return;
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken || idToken.length > 4096) {
      res.status(401).json({ error: 'Jeton invalide.' });
      return;
    }

    const cached = tokenCache.get(idToken);
    if (cached && cached.expiresAt > Date.now()) {
      (req as Request & { user?: VerifiedUser }).user = cached;
      next();
      return;
    }

    const apiKey = firebaseConfig.apiKey;
    if (!apiKey) {
      res.status(500).json({ error: 'Configuration Firebase absente côté serveur.' });
      return;
    }

    const verifyResp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(8000),
      }
    );

    if (!verifyResp.ok) {
      res.status(401).json({ error: 'Session expirée ou non autorisée.' });
      return;
    }

    const payload = (await verifyResp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const fbUser = payload.users?.[0];
    if (!fbUser?.localId || !fbUser.email || !fbUser.emailVerified) {
      res.status(403).json({ error: 'Adresse e-mail non vérifiée ou accès refusé.' });
      return;
    }

    const verified: VerifiedUser = {
      uid: fbUser.localId,
      email: fbUser.email,
      emailVerified: Boolean(fbUser.emailVerified),
      expiresAt: Date.now() + 60_000,
    };
    tokenCache.set(idToken, verified);
    (req as Request & { user?: VerifiedUser }).user = verified;
    next();
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Erreur de vérification session.' });
  }
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // Health
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: '3ADev Client Hunter', timestamp: new Date().toISOString() });
  });

  // SEO Sitemap & Robots
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      `User-agent: *\nAllow: /public\nDisallow: /dashboard\nDisallow: /leads\nDisallow: /inquiries\nDisallow: /settings\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : `${req.protocol}://${req.get('host')}`;
    const publicRoutes = [
      '/public',
      '/public/services',
      '/public/solutions',
      '/public/about',
      '/public/projects',
      '/public/request-project',
      '/public/contact',
      '/public/privacy',
    ];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${publicRoutes
      .map((r) => `  <url><loc>${baseUrl}${r}</loc><changefreq>weekly</changefreq></url>`)
      .join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Public Inquiry Validation & Rate Limiting (never stores raw data publicly)
  const inquiryValidationSchema = z.object({
    lastName: z.string().trim().min(1, 'Nom requis').max(100),
    firstName: z.string().trim().min(1, 'Prénom requis').max(100),
    company: z.string().trim().max(200).optional().default(''),
    country: z.string().trim().min(1, 'Pays requis').max(100),
    city: z.string().trim().max(100).optional().default(''),
    email: z.string().trim().email('Adresse e-mail invalide').max(200),
    phone: z.string().trim().max(40).optional().default(''),
    whatsapp: z.string().trim().max(40).optional().default(''),
    sector: z.string().trim().max(120).optional().default(''),
    serviceType: z.string().trim().min(1, 'Type de prestation requis').max(120),
    description: z.string().trim().min(10, 'Description trop courte (10 caractères min.)').max(5000),
    estimatedBudget: z.string().trim().max(120).optional().default(''),
    desiredTimeline: z.string().trim().max(120).optional().default(''),
    consentAccepted: z.literal(true, { message: 'Le consentement RGPD est obligatoire.' }),
    attachments: z
      .array(
        z.object({
          fileName: z.string().max(255),
          mimeType: z.enum([
            'application/pdf',
            'image/png',
            'image/jpeg',
            'text/plain',
            'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          ]),
          sizeBytes: z.number().positive().max(10 * 1024 * 1024),
        })
      )
      .max(5)
      .optional()
      .default([]),
  });

  app.post('/api/public/validate-inquiry', (req, res) => {
    const ip = req.ip || 'unknown';
    if (!checkRateLimit(`inquiry:${ip}`, 8, 10 * 60_000)) {
      res.status(429).json({ error: 'Trop de demandes envoyées récemment. Veuillez patienter quelques minutes.' });
      return;
    }

    const parsed = inquiryValidationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message || 'Formulaire invalide.' });
      return;
    }

    const data = parsed.data;
    const referenceCode = `3AD-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const normalizedWa = data.whatsapp ? normalizePhoneToWhatsApp(data.whatsapp) : null;

    res.json({
      ok: true,
      referenceCode,
      sanitized: {
        ...data,
        whatsapp: normalizedWa?.valid ? normalizedWa.formattedDisplay : data.whatsapp,
      },
    });
  });

  // Webhooks (WhatsApp Cloud API & Email)
  app.get('/api/webhooks/whatsapp', (req, res) => {
    const mode = req.query['hub.mode'];
    const token = String(req.query['hub.verify_token'] || '');
    const challenge = req.query['hub.challenge'];
    const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '';

    if (
      mode === 'subscribe' &&
      expected &&
      token.length === expected.length &&
      crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected))
    ) {
      res.status(200).send(String(challenge || ''));
      return;
    }
    res.sendStatus(403);
  });

  app.post('/api/webhooks/whatsapp', (req, res) => {
    const body = req.body as { object?: string; entry?: unknown[] };
    if (body?.object === 'whatsapp_business_account') {
      res.status(200).json({ received: true });
      return;
    }
    res.sendStatus(400);
  });

  app.post('/api/webhooks/email', (req, res) => {
    const event = req.body as { type?: string };
    if (!event?.type) {
      res.sendStatus(400);
      return;
    }
    res.status(200).json({ received: true, type: event.type });
  });

  // ---- Protected Admin Endpoints ----
  app.get('/api/integrations/status', verifyFirebaseAuth, (_req, res) => {
    res.json({ connectors: getConnectorStatuses() });
  });

  app.post('/api/integrations/test', verifyFirebaseAuth, async (req, res) => {
    const schema = z.object({
      key: z.enum([
        'gemini_search',
        'brave_search',
        'tavily_search',
        'google_places',
        'public_rfp',
        'resend_email',
        'whatsapp_cloud',
      ]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Connecteur invalide.' });
      return;
    }
    const result = await testConnector(parsed.data.key as ConnectorKey);
    res.json(result);
  });

  app.post('/api/hunter/interpret', verifyFirebaseAuth, async (req, res) => {
    try {
      const schema = z.object({
        query: z.string().min(2).max(1000),
        country: z.string().max(100).optional(),
        continent: z.string().max(80).optional(),
        city: z.string().max(100).optional(),
        sector: z.string().max(120).optional(),
        service: z.string().max(160).optional(),
        opportunityType: z.string().max(120).optional(),
        intentMode: z.enum(['active_intent', 'discovery', 'hybrid']).optional(),
        language: z.string().max(20).optional(),
        activeServices: z.array(z.string()).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Paramètres de requête invalides.' });
        return;
      }
      const interpreted = await interpretNaturalSearch(parsed.data);
      res.json(interpreted);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Erreur IA' });
    }
  });

  app.post('/api/hunter/search', verifyFirebaseAuth, async (req, res) => {
    try {
      const uid = (req as Request & { user?: VerifiedUser }).user?.uid || 'anon';
      if (!checkRateLimit(`hunter:${uid}`, 15, 60_000)) {
        res.status(429).json({ error: 'Limite de requêtes Hunter atteinte (15/min). Patientez un instant.' });
        return;
      }

      const schema = z.object({
        query: z.string().min(2).max(1000),
        country: z.string().max(100).optional(),
        continent: z.string().max(80).optional(),
        city: z.string().max(100).optional(),
        sector: z.string().max(120).optional(),
        service: z.string().max(160).optional(),
        opportunityType: z.string().max(120).optional(),
        intentMode: z.enum(['active_intent', 'discovery', 'hybrid']).default('hybrid'),
        language: z.string().max(20).default('fr'),
        maxResults: z.number().int().min(1).max(50).default(15),
        selectedSources: z.array(z.string()).default(['gemini_search']),
        activeServices: z.array(z.string()).default(INITIAL_SERVICES.map((s) => s.name)),
      });

      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'Critères de recherche invalides.' });
        return;
      }

      const result = await runMultiSourceHunterSearch(parsed.data);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Erreur moteur Hunter' });
    }
  });

  app.post('/api/audit/website', verifyFirebaseAuth, async (req, res) => {
    try {
      const schema = z.object({ url: z.string().min(4).max(1000) });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'URL invalide.' });
        return;
      }
      const audit = await runNonIntrusiveWebsiteAudit(parsed.data.url);
      res.json(audit);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Audit impossible' });
    }
  });

  app.post('/api/ai/analyze-lead', verifyFirebaseAuth, async (req, res) => {
    try {
      const schema = z.object({
        lead: z.record(z.string(), z.unknown()),
        websiteAudit: z.record(z.string(), z.unknown()).nullable().optional(),
        activeServices: z.array(z.string()).default(INITIAL_SERVICES.map((s) => s.name)),
        language: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Données prospect invalides.' });
        return;
      }
      const analysis = await analyzeLeadWithGemini(parsed.data);
      res.json(analysis);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Erreur analyse IA' });
    }
  });

  app.post('/api/ai/analyze-inquiry', verifyFirebaseAuth, async (req, res) => {
    try {
      const schema = z.object({
        inquiry: z.record(z.string(), z.unknown()),
        activeServices: z.array(z.string()).default(INITIAL_SERVICES.map((s) => s.name)),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Demande invalide.' });
        return;
      }
      const analysis = await analyzeInquiryWithGemini(parsed.data);
      res.json(analysis);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Erreur analyse demande' });
    }
  });

  app.post('/api/ai/draft-message', verifyFirebaseAuth, async (req, res) => {
    try {
      const schema = z.object({
        lead: z.record(z.string(), z.unknown()),
        channel: z.enum(['email', 'whatsapp']),
        templateType: z.string().max(120),
        language: z.string().optional(),
        senderName: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Paramètres invalides.' });
        return;
      }
      const draft = await generateOutreachDraft(parsed.data);
      res.json(draft);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Erreur génération message' });
    }
  });

  app.post('/api/ai/assistant', verifyFirebaseAuth, async (req, res) => {
    try {
      const schema = z.object({
        message: z.string().min(1).max(3000),
        history: z
          .array(
            z.object({
              role: z.enum(['user', 'assistant']),
              content: z.string().max(8000),
            })
          )
          .default([]),
        leadsContext: z.array(z.record(z.string(), z.unknown())).default([]),
        inquiriesContext: z.array(z.record(z.string(), z.unknown())).default([]),
        activeServices: z.array(z.string()).default(INITIAL_SERVICES.map((s) => s.name)),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Requête assistant invalide.' });
        return;
      }
      const reply = await runSalesAssistantChat(parsed.data);
      res.json({ reply });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Erreur Assistant IA' });
    }
  });

  app.post('/api/email/send', verifyFirebaseAuth, async (req, res) => {
    try {
      const schema = z.object({
        to: z.string().email().max(200),
        subject: z.string().min(1).max(300),
        body: z.string().min(1).max(10000),
        fromEmail: z.string().max(200).optional(),
        replyTo: z.string().email().max(200).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message || 'E-mail invalide.' });
        return;
      }
      const result = await sendEmailViaResend(parsed.data);
      res.status(result.ok ? 200 : 400).json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Erreur envoi e-mail' });
    }
  });

  app.post('/api/whatsapp/send', verifyFirebaseAuth, async (req, res) => {
    try {
      const schema = z.object({
        toE164Digits: z.string().min(7).max(20),
        messageText: z.string().min(1).max(4000),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'Paramètres WhatsApp invalides.' });
        return;
      }
      const result = await sendWhatsAppCloudMessage(parsed.data);
      res.status(result.ok ? 200 : 400).json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Erreur WhatsApp Cloud API' });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const PORT = Number(process.env.PORT || 3000);

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`3ADev Client Hunter server listening on http://localhost:${PORT}`);
  });
}

// Start HTTP server unless imported in unit test mode
if (process.env.NODE_ENV !== 'test') {
  startServer();
}
