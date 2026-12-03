import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sha256Hex } from './sha256';

test('matches the standard SHA-256 empty-string vector', () => {
  assert.equal(
    sha256Hex(''),
    'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
  );
});

test('matches the standard SHA-256 abc vector', () => {
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
  );
});

test('hashes UTF-8 Arabic text deterministically', () => {
  assert.equal(
    sha256Hex('مرحبا بالعالم'),
    '9262a0a791605071a500c1a15bef2d5efcc6c8f198567105e9ab364811377e9f',
  );
});

test('handles inputs spanning multiple SHA-256 blocks', () => {
  assert.equal(
    sha256Hex('a'.repeat(1000)),
    '41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3',
  );
});

test('matches the standard quick-brown-fox vector', () => {
  assert.equal(
    sha256Hex('The quick brown fox jumps over the lazy dog'),
    'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592',
  );
});
