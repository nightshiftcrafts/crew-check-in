import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import {
  canonicalLeadToken,
  leadTokenMatches,
  normalizeLeadToken,
} from "./lead-auth";

const ORIGINAL = process.env.LEAD_TOKEN;

afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.LEAD_TOKEN;
  else process.env.LEAD_TOKEN = ORIGINAL;
});

describe("lead token normalization", () => {
  it("trims, strips wrapping quotes, and decodes URI components", () => {
    assert.equal(normalizeLeadToken('  "Crew Lead"  '), "Crew Lead");
    assert.equal(normalizeLeadToken("Crew%20Lead"), "Crew Lead");
    assert.equal(normalizeLeadToken("%20Crew%20Lead%20"), "Crew Lead");
    assert.equal(canonicalLeadToken("  Crew Lead  "), "crew lead");
  });
});

describe("lead token matching", () => {
  it("accepts mixed case, surrounding spaces, and spaces inside the token", async () => {
    process.env.LEAD_TOKEN = '  "Crew Lead"  ';
    assert.equal(await leadTokenMatches("crew lead"), true);
    assert.equal(await leadTokenMatches("CREW LEAD"), true);
    assert.equal(await leadTokenMatches("  Crew Lead  "), true);
    assert.equal(await leadTokenMatches("Crew%20Lead"), true);
    assert.equal(await leadTokenMatches("  crew%20lead  "), true);
    assert.equal(await leadTokenMatches("wrong token"), false);
  });

  it("matches a quoted env value against a phone-typed passphrase", async () => {
    process.env.LEAD_TOKEN = "'Night Shift 42'";
    assert.equal(await leadTokenMatches("night shift 42"), true);
    assert.equal(await leadTokenMatches(" Night Shift 42 "), true);
  });
});
