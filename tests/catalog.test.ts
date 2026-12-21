import { test } from "node:test";
import assert from "node:assert/strict";
import { conflicts } from "../lib/catalog";
import { hash, verify } from "../lib/password";
test("NAT protocol overlaps include combined TCP/UDP", () => {
  assert.equal(conflicts("TCP", "UDP"), false);
  assert.equal(conflicts("TCP", "TCP"), true);
  assert.equal(conflicts("TCP/UDP", "UDP"), true);
  assert.equal(conflicts("TCP", "TCP/UDP"), true);
});
test("Passwords are salted and validated", () => {
  const a = hash("test-password-123");
  assert.notEqual(a, hash("test-password-123"));
  assert.equal(verify("test-password-123", a), true);
  assert.equal(verify("wrong", a), false);
  assert.equal(verify("wrong", "invalid"), false);
});
