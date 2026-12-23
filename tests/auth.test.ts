import test from "node:test";
import assert from "node:assert/strict";
import { accountSchema, emailInputSchema, loginSchema, passwordResetSchema } from "../src/lib/authValidation";
import { hashPassword, verifyPassword } from "../src/lib/password";
import { assistanceEligible, sharedNeighbours } from "../src/lib/trustRules";
import { locationUpdateSchema } from "../src/lib/locationValidation";
import { nextHelpStatus } from "../src/lib/assistanceRules";
import { retrieveKnowledge } from "../src/lib/knowledgeBase";

test("account input normalizes email and rejects weak or out-of-range values", () => {
  const valid = accountSchema.safeParse({ email: "  SENIOR@example.com ", password: "a-long-safe-password", role: "senior", age: 70, city: "Pune" });
  assert.equal(valid.success, true);
  if (valid.success) assert.equal(valid.data.email, "senior@example.com");
  assert.equal(accountSchema.safeParse({ email: "x", password: "short", role: "admin", age: 17, city: "" }).success, false);
  assert.equal(accountSchema.safeParse({ email: "provider@example.com", password: "a-long-safe-password", role: "service_provider", age: 40, city: "Pune" }).success, true);
  assert.equal(accountSchema.safeParse({ email: "admin@example.com", password: "a-long-safe-password", role: "admin", age: 40, city: "Pune" }).success, false);
  assert.equal(accountSchema.safeParse({ email: "provider@example.com", password: "a-long-safe-password", role: "service_provider", age: 40, city: "Pune" }).success, true);
  assert.equal(accountSchema.safeParse({ email: "admin@example.com", password: "a-long-safe-password", role: "admin", age: 40, city: "Pune" }).success, false);
});

test("login and recovery inputs validate email, password, and reset token", () => {
  assert.equal(loginSchema.safeParse({ email: "person@example.com", password: "x" }).success, true);
  assert.equal(loginSchema.safeParse({ email: "person@example.com", password: "x", userId: 1 }).success, true);
  assert.equal(emailInputSchema.safeParse({ email: "not-an-email" }).success, false);
  assert.equal(passwordResetSchema.safeParse({ token: "short", password: "long-enough-password" }).success, false);
});

test("password hashes are salted, verifiable, and reject a wrong password", async () => {
  const first = await hashPassword("correct horse battery staple");
  const second = await hashPassword("correct horse battery staple");
  assert.notEqual(first, second);
  assert.equal(await verifyPassword("correct horse battery staple", first), true);
  assert.equal(await verifyPassword("wrong password", first), false);
  assert.equal(await verifyPassword("whatever", "invalid"), false);
});

test("mutual connections use the intersection of active neighbor IDs", () => {
  assert.deepEqual(sharedNeighbours([2, 3, 4, 4], [4, 2, 8]), [2, 4]);
  assert.deepEqual(sharedNeighbours([], [2]), []);
});

test("eligibility requires senior approval and family approval when required", () => {
  assert.equal(assistanceEligible(false, false, false), false);
  assert.equal(assistanceEligible(true, false, false), true);
  assert.equal(assistanceEligible(true, true, false), false);
  assert.equal(assistanceEligible(true, true, true), true);
});

test("location sharing validates coordinates and bounds the viewer list", () => {
  assert.equal(locationUpdateSchema.safeParse({ enabled: true, latitude: 28.6, longitude: 77.2, allowedUserIds: [2] }).success, true);
  assert.equal(locationUpdateSchema.safeParse({ enabled: true, latitude: 91, longitude: 0 }).success, false);
  assert.equal(locationUpdateSchema.safeParse({ enabled: true, allowedUserIds: [] }).success, false);
});

test("help requests permit only valid role-bound lifecycle transitions", () => {
  assert.equal(nextHelpStatus("open", "accept", false, false), "assigned");
  assert.equal(nextHelpStatus("open", "accept", true, false), null);
  assert.equal(nextHelpStatus("assigned", "start", false, true), "in_progress");
  assert.equal(nextHelpStatus("assigned", "start", false, false), null);
  assert.equal(nextHelpStatus("in_progress", "complete", true, false), "completed");
  assert.equal(nextHelpStatus("completed", "cancel", true, false), null);
});

test("RAG retrieval grounds product questions in the matching GROWNET guide", () => {
  assert.equal(retrieveKnowledge("How do I stop sharing my location?", 1)[0]?.id, "location");
  assert.equal(retrieveKnowledge("Can this call emergency services?", 1)[0]?.id, "sos");
  assert.equal(retrieveKnowledge("Tell me a joke about a purple dragon", 2).length, 0);
});
