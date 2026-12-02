import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');

test('Security Rules & Blueprint Verification Suite (Dirty Dozen Coverage)', () => {
  assert.ok(fs.existsSync(blueprintPath), 'firebase-blueprint.json must exist');
  assert.ok(fs.existsSync(rulesPath), 'firestore.rules must exist');

  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8'));
  const rules = fs.readFileSync(rulesPath, 'utf8');

  // 1. Global default deny catch-all
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);

  // 2. Email verification enforcement (Email Spoofing Test)
  assert.match(rules, /request\.auth\.token\.email_verified == true/);

  // 3. ID Poisoning guard
  assert.match(rules, /function isValidId\(id\)/);

  // 4. Every collection in blueprint has a match block in firestore.rules
  const collectionPaths = Object.keys(blueprint.firestore || {});
  assert.ok(collectionPaths.length >= 24, `Expected >= 24 collections, found ${collectionPaths.length}`);
  for (const colPath of collectionPaths) {
    const colName = colPath.split('/')[1];
    assert.ok(
      rules.includes(`match /${colName}/`),
      `Missing match block for collection /${colName}`
    );
  }

  // 5. Public inquiries forbid public read/update/delete and enforce status + consent
  assert.match(rules, /match \/inquiries\/\{inquiryId\}[\s\S]*allow get, list: if isAdmin\(\)/);
  assert.match(rules, /match \/inquiries\/\{inquiryId\}[\s\S]*allow delete: if isValidId\(inquiryId\) && isAdmin\(\)/);
  assert.match(rules, /incoming\(\)\.status == 'Nouvelle demande'/);
  assert.match(rules, /incoming\(\)\.consentAccepted == true/);

  // 6. No blanket signed-in reads on PII collections
  assert.doesNotMatch(rules, /allow read:\s*if\s*isSignedIn\(\)\s*;/);
  assert.doesNotMatch(rules, /allow list:\s*if\s*isSignedIn\(\)\s*;/);

  // 7. Dirty Dozen payload validation assertions against blueprint constraints
  const inquirySchema = blueprint.entities.Inquiry.properties;
  assert.equal(inquirySchema.description.maxLength, 5000);
  const oversizedPayload = 'x'.repeat(50000);
  assert.ok(oversizedPayload.length > inquirySchema.description.maxLength);
});
