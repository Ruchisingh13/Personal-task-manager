import assert from 'node:assert/strict';
import test from 'node:test';

import {
  normalizeStatus,
  validateCreateTask,
  validateIdempotencyKey,
  validateUpdateTask,
} from '../lib/task-validation';

test('normalizeStatus normalizes valid statuses case-insensitively and rejects invalid values', () => {
  assert.equal(normalizeStatus('pending'), 'PENDING');
  assert.equal(normalizeStatus('  in_progress '), 'IN_PROGRESS');
  assert.equal(normalizeStatus('COMPLETED'), 'COMPLETED');
  assert.equal(normalizeStatus('DONE'), null);
  assert.equal(normalizeStatus(123), null);
});

test('validateCreateTask enforces required title, trims fields, and defaults status to PENDING', () => {
  const valid = validateCreateTask({
    title: '  Write automated tests  ',
    description: '  Cover auth and idempotency  ',
  });

  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.title, 'Write automated tests');
    assert.equal(valid.data.description, 'Cover auth and idempotency');
    assert.equal(valid.data.status, 'PENDING');
  }

  const shortTitle = validateCreateTask({ title: 'A' });
  assert.equal(shortTitle.ok, false);
  if (!shortTitle.ok) {
    assert.ok(shortTitle.errors.title);
  }

  const nonObject = validateCreateTask(['not', 'an', 'object']);
  assert.equal(nonObject.ok, false);
  if (!nonObject.ok) {
    assert.ok(nonObject.errors.body);
  }
});

test('validateCreateTask rejects invalid status and overly long idempotencyKey', () => {
  const invalidStatus = validateCreateTask({
    title: 'Valid task',
    status: 'UNKNOWN',
  });
  assert.equal(invalidStatus.ok, false);
  if (!invalidStatus.ok) {
    assert.ok(invalidStatus.errors.status);
  }

  const badKey = validateCreateTask({
    title: 'Valid task',
    idempotencyKey: 'x'.repeat(129),
  });
  assert.equal(badKey.ok, false);
  if (!badKey.ok) {
    assert.ok(badKey.errors.idempotencyKey);
  }
});

test('validateUpdateTask requires at least one valid updatable field', () => {
  const empty = validateUpdateTask({});
  assert.equal(empty.ok, false);
  if (!empty.ok) {
    assert.ok(empty.errors.body);
  }

  const validPatch = validateUpdateTask({
    status: 'completed',
    description: null,
  });
  assert.equal(validPatch.ok, true);
  if (validPatch.ok) {
    assert.equal(validPatch.data.status, 'COMPLETED');
    assert.equal(validPatch.data.description, null);
  }
});

test('validateIdempotencyKey validates empty and valid keys', () => {
  assert.equal(validateIdempotencyKey(undefined), undefined);
  assert.equal(validateIdempotencyKey('   '), null);
  assert.equal(validateIdempotencyKey('  idem-key-1  '), 'idem-key-1');
});
