import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calloutSummaryText,
  formatCheckInStamp,
  isLateEta,
  smsHref,
} from "./board-format";
import type { CalloutDetail } from "./types";

describe("lead board formatting", () => {
  it("formats check-in stamps with a short status and clock time", () => {
    const stamp = formatCheckInStamp("in", "2027-01-06T14:42:00.000Z");
    assert.match(stamp, /^In · /);
    assert.equal(formatCheckInStamp("pending", null), "Pending");
    assert.equal(formatCheckInStamp("late", null), "Late");
  });

  it("accepts only the quick late ETA pills", () => {
    assert.equal(isLateEta("+10 min"), true);
    assert.equal(isLateEta("+15 min"), true);
    assert.equal(isLateEta("+30 min"), true);
    assert.equal(isLateEta("+45 min"), true);
    assert.equal(isLateEta("+1 hr"), false);
  });

  it("builds a pasteable callout summary with late ETA and note", () => {
    const detail: CalloutDetail = {
      id: "ces2027",
      jobName: "CES 2027 — Floor Setup",
      callTime: "Tue Jan 6, 2027 · 6:00 AM",
      location: "Las Vegas Convention Center — North Hall",
      notes: "",
      createdAt: "2027-01-01T00:00:00.000Z",
      members: [
        {
          id: "m-maria",
          calloutId: "ces2027",
          name: "Maria Santos",
          role: "Crew Chief",
          phone: "555-0101",
          status: "in",
          note: "",
          eta: "",
          repliedAt: "2027-01-06T14:42:00.000Z",
          token: "tokentokentoken1",
        },
        {
          id: "m-james",
          calloutId: "ces2027",
          name: "James Chen",
          role: "Stagehand",
          phone: "555-0102",
          status: "late",
          note: "stuck in traffic",
          eta: "+15 min",
          repliedAt: "2027-01-06T14:50:00.000Z",
          token: "tokentokentoken2",
        },
      ],
    };
    const summary = calloutSummaryText(detail);
    assert.match(summary, /Confirmed 1 · Late 1 · Out 0 · Pending 0 · 2 crew/);
    assert.match(summary, /Maria Santos — In · /);
    assert.match(summary, /James Chen — Late · .+ — \+15 min — stuck in traffic/);
  });

  it("builds a mobile sms link with an encoded body", () => {
    assert.equal(
      smsHref("555-0101", "Check in: https://example.test/c/ces2027"),
      "sms:5550101?body=Check%20in%3A%20https%3A%2F%2Fexample.test%2Fc%2Fces2027",
    );
  });
});
