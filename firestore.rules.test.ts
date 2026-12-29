import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const rulesPath = path.resolve('firestore.rules');
const draftPath = path.resolve('DRAFT_firestore.rules');
const blueprintPath = path.resolve('firebase-blueprint.json');

const getActiveRules = () =>
  fs.existsSync(rulesPath) ? fs.readFileSync(rulesPath, 'utf8') : fs.readFileSync(draftPath, 'utf8');

test('blueprint defines all 9 Cantoon Firestore collections with valid schema references', () => {
  const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
    entities: Record<string, { required?: string[]; properties: Record<string, unknown> }>;
    firestore: Record<string, { schema: { $ref: string } }>;
  };

  const expectedPaths = [
    '/users/{userId}',
    '/users/{userId}/private/{docId}',
    '/users/{userId}/concepts/{conceptId}',
    '/users/{userId}/lessons/{lessonId}',
    '/users/{userId}/projects/{projectDocId}',
    '/users/{userId}/xpLedger/{entryId}',
    '/users/{userId}/dailyMinutes/{dateKey}',
    '/users/{userId}/unitSkips/{unitId}',
    '/users/{userId}/events/{eventId}',
  ];

  for (const p of expectedPaths) {
    assert.ok(blueprint.firestore[p], `Missing blueprint path: ${p}`);
    const refName = blueprint.firestore[p].schema.$ref.replace('#/entities/', '');
    assert.ok(blueprint.entities[refName], `Missing entity ${refName} for path ${p}`);
  }
});

test('rules start with default-deny catch-all and use rules_version 2', () => {
  const rules = getActiveRules();
  assert.match(rules, /^rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
});

test('rules cover all blueprint collections and block Dirty Dozen vectors', () => {
  const rules = getActiveRules();
  // Dirty Dozen checks: verified email, owner isolation, master gate, PII isolation, append-only ledgers, strict keys
  assert.match(rules, /request\.auth\.token\.email_verified == true/);
  assert.match(rules, /function isParentUserOwner\(userId\)/);
  assert.match(rules, /match \/private\/\{docId\}/);
  assert.match(rules, /allow list: if false;/);
  assert.match(rules, /match \/xpLedger\/\{entryId\}[\s\S]*?allow update: if false;/);
  assert.match(rules, /match \/events\/\{eventId\}[\s\S]*?allow update: if false;/);
  assert.match(rules, /data\.keys\(\)\.hasAll\(/);
  assert.match(rules, /data\.keys\(\)\.hasOnly\(/);
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(/);
  assert.match(rules, /incoming\(\)\.createdAt == request\.time/);
  assert.match(rules, /incoming\(\)\.updatedAt == request\.time/);
  assert.match(rules, /existing\(\)\.ownerId == request\.auth\.uid/);
  // Never allow blanket signed-in reads or list delegation
  assert.doesNotMatch(rules, /allow (read|list): if isSignedIn\(\);/);
});
