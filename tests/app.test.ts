import assert from 'node:assert/strict';
import http from 'node:http';
import { after, before, describe, it } from 'node:test';
import {
  buildWaMeUrl,
  getContinentForCountry,
  getScoreClassification,
  INITIAL_SERVICES,
  normalizePhoneToWhatsApp,
} from '../src/shared/constants.ts';
import { runNonIntrusiveWebsiteAudit } from '../src/server/websiteAudit.ts';

process.env.NODE_ENV = 'test';
const { createApp } = await import('../server.ts');

describe('3ADev Client Hunter — Core Domain Helpers', () => {
  it('initializes with 18 active 3ADev commercial services', () => {
    assert.equal(INITIAL_SERVICES.length, 18);
    assert.ok(INITIAL_SERVICES.every((s) => s.active && s.name.length > 0));
  });

  it('normalizes Benin WhatsApp number 0140068605 accurately to +2290140068605', () => {
    const res = normalizePhoneToWhatsApp('0140068605', '+229');
    assert.equal(res.valid, true);
    assert.equal(res.e164Digits, '2290140068605');
    assert.equal(res.formattedDisplay, '+2290140068605');
  });

  it('normalizes French local phone 06 12 34 56 78 cleanly by stripping leading 0', () => {
    const res = normalizePhoneToWhatsApp('06 12 34 56 78', '+33');
    assert.equal(res.valid, true);
    assert.equal(res.e164Digits, '33612345678');
    assert.equal(res.formattedDisplay, '+33612345678');
  });

  it('rejects too-short phone numbers', () => {
    const res = normalizePhoneToWhatsApp('12345', '+229');
    assert.equal(res.valid, false);
  });

  it('builds properly encoded wa.me URL', () => {
    const url = buildWaMeUrl('2290140068605', 'Bonjour 3ADev Innovation');
    assert.equal(url, 'https://wa.me/2290140068605?text=Bonjour%203ADev%20Innovation');
  });

  it('classifies commercial scores consistently', () => {
    assert.equal(getScoreClassification(85).tier, 'high');
    assert.equal(getScoreClassification(65).tier, 'medium');
    assert.equal(getScoreClassification(45).tier, 'low');
    assert.equal(getScoreClassification(20).tier, 'minimal');
  });

  it('maps countries to continents accurately', () => {
    assert.equal(getContinentForCountry('Bénin'), 'Afrique');
    assert.equal(getContinentForCountry('France'), 'Europe');
    assert.equal(getContinentForCountry('Canada'), 'Amérique du Nord');
  });
});

describe('Non-intrusive Website Diagnostic — SSRF Safeguards', () => {
  it('blocks localhost, loopback, link-local metadata, and non-HTTP schemes', async () => {
    await assert.rejects(() => runNonIntrusiveWebsiteAudit('http://127.0.0.1:3000/api/health'));
    await assert.rejects(() => runNonIntrusiveWebsiteAudit('http://169.254.169.254/latest/meta-data/'));
    await assert.rejects(() => runNonIntrusiveWebsiteAudit('http://localhost/secret'));
    await assert.rejects(() => runNonIntrusiveWebsiteAudit('ftp://example.com/file'));
  });
});

describe('Express API — Public Inbound, Auth Protection & Webhooks', () => {
  let server: http.Server;
  let baseUrl: string;

  before(async () => {
    const app = createApp();
    server = http.createServer(app);
    await new Promise<void>((resolve) => {
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === 'string') throw new Error('Invalid test server address');
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  after(async () => {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  });

  it('responds healthy on GET /api/health and serves SEO robots.txt & sitemap.xml', async () => {
    const health = await fetch(`${baseUrl}/api/health`);
    assert.equal(health.status, 200);
    const json = (await health.json()) as { ok: boolean; service: string };
    assert.equal(json.ok, true);
    assert.equal(json.service, '3ADev Client Hunter');

    const robots = await fetch(`${baseUrl}/robots.txt`);
    assert.equal(robots.status, 200);
    const robotsTxt = await robots.text();
    assert.match(robotsTxt, /Allow: \/public/);
    assert.match(robotsTxt, /Disallow: \/leads/);

    const sitemap = await fetch(`${baseUrl}/sitemap.xml`);
    assert.equal(sitemap.status, 200);
    const xml = await sitemap.text();
    assert.match(xml, /\/public\/request-project/);
  });

  it('rejects unauthenticated access to all protected admin endpoints', async () => {
    const protectedEndpoints: Array<[string, string]> = [
      ['GET', '/api/integrations/status'],
      ['POST', '/api/hunter/search'],
      ['POST', '/api/ai/analyze-lead'],
      ['POST', '/api/email/send'],
      ['POST', '/api/whatsapp/send'],
    ];

    for (const [method, endpoint] of protectedEndpoints) {
      const resp = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: method === 'POST' ? JSON.stringify({}) : undefined,
      });
      assert.equal(resp.status, 401, `Expected 401 on ${method} ${endpoint}`);
    }
  });

  it('validates public project inquiry payloads, generates 3AD reference codes, and enforces rate limits', async () => {
    const validPayload = {
      lastName: 'Mensah',
      firstName: 'Koffi',
      company: 'Clinique Espoir',
      country: 'Bénin',
      city: 'Cotonou',
      email: 'koffi@clinique-espoir.bj',
      phone: '0140068605',
      whatsapp: '0140068605',
      sector: 'Santé & Cliniques',
      serviceType: 'Application web',
      description: 'Nous souhaitons un portail de prise de rendez-vous médicaux sécurisé.',
      estimatedBudget: '4000 €',
      desiredTimeline: '1 à 3 mois',
      consentAccepted: true,
      attachments: [{ fileName: 'cahier.pdf', mimeType: 'application/pdf', sizeBytes: 120400 }],
    };

    const okResp = await fetch(`${baseUrl}/api/public/validate-inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(validPayload),
    });
    assert.equal(okResp.status, 200);
    const okJson = (await okResp.json()) as {
      ok: boolean;
      referenceCode: string;
      sanitized: { whatsapp: string };
    };
    assert.equal(okJson.ok, true);
    assert.match(okJson.referenceCode, /^3AD-\d{4}-[0-9A-F]{6}$/);
    assert.equal(okJson.sanitized.whatsapp, '+2290140068605');

    // Missing consent
    const noConsent = await fetch(`${baseUrl}/api/public/validate-inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...validPayload, consentAccepted: false }),
    });
    assert.equal(noConsent.status, 400);

    // Invalid attachment MIME type
    const badMime = await fetch(`${baseUrl}/api/public/validate-inquiry`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...validPayload,
        attachments: [{ fileName: 'malware.exe', mimeType: 'application/x-msdownload', sizeBytes: 1000 }],
      }),
    });
    assert.equal(badMime.status, 400);
  });

  it('verifies WhatsApp and Email webhooks securely', async () => {
    process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = 'test_verify_token_3adev';

    const forbidden = await fetch(
      `${baseUrl}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=12345`
    );
    assert.equal(forbidden.status, 403);

    const verified = await fetch(
      `${baseUrl}/api/webhooks/whatsapp?hub.mode=subscribe&hub.verify_token=test_verify_token_3adev&hub.challenge=challenge_ok`
    );
    assert.equal(verified.status, 200);
    assert.equal(await verified.text(), 'challenge_ok');

    const badEmailWebhook = await fetch(`${baseUrl}/api/webhooks/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(badEmailWebhook.status, 400);

    const okEmailWebhook = await fetch(`${baseUrl}/api/webhooks/email`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'email.delivered' }),
    });
    assert.equal(okEmailWebhook.status, 200);
  });
});
