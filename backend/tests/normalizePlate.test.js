const { test } = require('node:test');
const assert = require('node:assert/strict');
const { normalizePlate } = require('../src/utils/normalizePlate');

test('old zonal Latins inputs with different formatting match', () => {
  assert.equal(normalizePlate('Ba 54 Pa 1234'), 'BA54PA1234');
  assert.equal(normalizePlate('ba54pa1234'), 'BA54PA1234');
  assert.equal(normalizePlate('BA-54-PA-1234'), 'BA54PA1234');
  assert.equal(normalizePlate('Ba.54.Pa.1234'), 'BA54PA1234');
});

test('old zonal Devanagari input matches Latin', () => {
  assert.equal(normalizePlate('बा ५४ प १२३४'), 'BA54PA1234');
  assert.equal(normalizePlate('बा१२प१२३४'), 'BA12PA1234');
});

test('new embossed provincial plates match, serial leading zero ignored', () => {
  assert.equal(normalizePlate('BAGMATI A AA 1234'), 'BAGMATIAAA1234');
  assert.equal(normalizePlate('bagmati a aa 1234'), 'BAGMATIAAA1234');
  assert.equal(normalizePlate('Bagmati AAA0123'), 'BAGMATIAAA123');
  assert.equal(normalizePlate('GANDAKI A AA 0123'), 'GANDAKIAAA123');
});

test('invalid inputs return empty string', () => {
  assert.equal(normalizePlate(''), '');
  assert.equal(normalizePlate('x'), '');
  assert.equal(normalizePlate('1234'), '');
  assert.equal(normalizePlate(null), '');
  assert.equal(normalizePlate(undefined), '');
});
