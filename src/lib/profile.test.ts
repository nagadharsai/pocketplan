import assert from "node:assert/strict";
import { deployProfile, localTools, signupsOpen, userAllowed } from "./profile.ts";

// Fake ids only.
const OWNER = "11111111-2222-4333-8444-555555555555";
const OTHER = "99999999-2222-4333-8444-555555555555";

// On a person's own computer nothing needs setting: today's behaviour.
const local = deployProfile({});
assert.deepEqual(local, { ok: true, profile: "local", owner: null });
assert.equal(localTools(local), true);
assert.equal(userAllowed(local, OTHER), true);
assert.equal(userAllowed(local, null), false);

// Hosted with no profile, an unknown one, or local on a host: fail closed.
for (const env of [{ VERCEL: "1" }, { BROKE_HOSTED: "1" }, { POCKETPLAN_PROFILE: "admin" }, { POCKETPLAN_PROFILE: "local", VERCEL: "1" }]) {
  const s = deployProfile(env);
  assert.equal(s.ok, false, JSON.stringify(env));
  assert.equal(userAllowed(s, OWNER), false);
  assert.equal(localTools(s), false);
  assert.equal(signupsOpen(s), false);
}

// Public: anyone signed in, each in their own workspace. No setup tools. An owner id is a mistake.
const pub = deployProfile({ POCKETPLAN_PROFILE: "public", VERCEL: "1" });
assert.deepEqual(pub, { ok: true, profile: "public", owner: null });
assert.equal(userAllowed(pub, OTHER), true);
assert.equal(localTools(pub), false);
assert.equal(signupsOpen(pub), true);
assert.equal(deployProfile({ POCKETPLAN_PROFILE: "public", POCKETPLAN_OWNER_ID: OWNER }).ok, false);

// Personal: only the owner, by verified id. Case of the id doesn't matter; anything else does.
const mine = deployProfile({ POCKETPLAN_PROFILE: "personal", POCKETPLAN_OWNER_ID: OWNER.toUpperCase(), VERCEL: "1" });
assert.equal(mine.ok, true);
assert.equal(userAllowed(mine, OWNER), true);
assert.equal(userAllowed(mine, OTHER), false);
assert.equal(userAllowed(mine, ""), false);
assert.equal(signupsOpen(mine), false);
assert.equal(localTools(mine), false);
for (const id of [undefined, "", "owner@example.test", "not-a-uuid"]) assert.equal(deployProfile({ POCKETPLAN_PROFILE: "personal", POCKETPLAN_OWNER_ID: id }).ok, false);

console.log("profile ok");
