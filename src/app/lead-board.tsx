"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { CalloutDetail, CalloutSummary, Member, MemberStatus } from "@/lib/types";

type Filter = "all" | "in" | "out" | "pending";

function statusLabel(status: MemberStatus): string {
  if (status === "in") return "I'm In";
  if (status === "out") return "Can't Make It";
  return "Pending";
}

function formatWhen(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    area.remove();
    return ok;
  }
}

export function LeadBoard({ leadToken }: { leadToken: string }) {
  const leadHeaders = { "x-lead-token": leadToken };
  const [callouts, setCallouts] = useState<CalloutSummary[]>([]);
  const [selectedId, setSelectedId] = useState("ces2027");
  const [detail, setDetail] = useState<CalloutDetail | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [error, setError] = useState("");
  const [flash, setFlash] = useState("");
  const [busy, setBusy] = useState(false);
  const [addName, setAddName] = useState("");
  const [jobName, setJobName] = useState("");
  const [callTime, setCallTime] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [crewText, setCrewText] = useState("");
  const [origin, setOrigin] = useState("");

  useEffect(() => {
    setOrigin(window.location.origin);
    const params = new URLSearchParams(window.location.search);
    const id = params.get("id");
    if (id) setSelectedId(id);
  }, []);

  const loadList = useCallback(async () => {
    const res = await fetch("/api/callouts", {
      cache: "no-store",
      headers: { "x-lead-token": leadToken },
    });
    if (!res.ok) throw new Error("Could not load callouts");
    const data = (await res.json()) as { callouts: CalloutSummary[] };
    setCallouts(data.callouts);
    return data.callouts;
  }, [leadToken]);

  const loadDetail = useCallback(async (id: string) => {
    const res = await fetch(`/api/callouts/${id}`, {
      cache: "no-store",
      headers: { "x-lead-token": leadToken },
    });
    if (!res.ok) throw new Error("Could not load this callout");
    const data = (await res.json()) as { callout: CalloutDetail };
    setDetail(data.callout);
  }, [leadToken]);

  const refresh = useCallback(async () => {
    try {
      const list = await loadList();
      const id = selectedId || list[0]?.id;
      if (id) await loadDetail(id);
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refresh failed");
    }
  }, [loadDetail, loadList, selectedId]);

  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => {
      void refresh();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [refresh]);

  const members = useMemo(() => detail?.members ?? [], [detail]);
  const counts = useMemo(() => {
    return {
      confirmed: members.filter((m) => m.status === "in").length,
      out: members.filter((m) => m.status === "out").length,
      pending: members.filter((m) => m.status === "pending").length,
      total: members.length,
    };
  }, [members]);

  const visible = members.filter((m) => (filter === "all" ? true : m.status === filter));

  const groupLink = detail && origin ? `${origin}/c/${detail.id}` : "";

  function shareMessage(): string {
    if (!detail) return "";
    const lines = [
      detail.jobName,
      `When: ${detail.callTime}`,
      `Where: ${detail.location}`,
    ];
    if (detail.notes) lines.push(detail.notes);
    lines.push(`Check in: ${groupLink}`);
    return lines.join("\n");
  }

  async function flashCopy(label: string, text: string) {
    const ok = await copyText(text);
    setFlash(ok ? `${label} copied` : "Copy failed — select the text instead");
  }

  async function createNew(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/callouts", {
        method: "POST",
        headers: { "content-type": "application/json", ...leadHeaders },
        body: JSON.stringify({ jobName, callTime, location, notes, crewText }),
      });
      const data = (await res.json()) as { callout?: CalloutDetail; error?: string };
      if (!res.ok || !data.callout) throw new Error(data.error || "Could not create callout");
      setJobName("");
      setCallTime("");
      setLocation("");
      setNotes("");
      setCrewText("");
      setSelectedId(data.callout.id);
      setDetail(data.callout);
      window.history.replaceState(null, "", `/lead/${encodeURIComponent(leadToken)}?id=${data.callout.id}`);
      await loadList();
      setFlash("Callout created");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create callout");
    } finally {
      setBusy(false);
    }
  }

  async function addPerson(event: React.FormEvent) {
    event.preventDefault();
    if (!detail || !addName.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/callouts/${detail.id}/members`, {
        method: "POST",
        headers: { "content-type": "application/json", ...leadHeaders },
        body: JSON.stringify({ name: addName }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not add person");
      setAddName("");
      await loadDetail(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add person");
    } finally {
      setBusy(false);
    }
  }

  async function removePerson(member: Member) {
    if (!detail) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/callouts/${detail.id}/members?memberId=${encodeURIComponent(member.id)}`,
        { method: "DELETE", headers: leadHeaders },
      );
      if (!res.ok) throw new Error("Could not remove person");
      await loadDetail(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove person");
    } finally {
      setBusy(false);
    }
  }

  async function setStatus(member: Member, status: MemberStatus) {
    if (!detail) return;
    try {
      const res = await fetch(`/api/callouts/${detail.id}/members`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...leadHeaders },
        body: JSON.stringify({ memberId: member.id, status }),
      });
      if (!res.ok) throw new Error("Could not update status");
      await loadDetail(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status");
    }
  }

  function cycleStatus(member: Member) {
    const next: MemberStatus =
      member.status === "pending" ? "in" : member.status === "in" ? "out" : "pending";
    void setStatus(member, next);
  }

  const pendingNames = members.filter((m) => m.status === "pending").map((m) => m.name);

  return (
    <main>
      <h1>Crew Check-In</h1>
      <p className="tiny">v0.1 prototype · lead board · auto-refresh every 3s</p>
      <p className="tiny">Keep this lead link private. Crew only need the check-in link.</p>

      {error ? <p className="err">{error}</p> : null}
      {flash ? <p className="ok">{flash}</p> : null}

      <fieldset>
        <legend>Callouts</legend>
        {callouts.length === 0 ? <p>No callouts yet.</p> : null}
        {callouts.map((item) => (
          <div key={item.id}>
            <button
              type="button"
              className={item.id === selectedId ? "chip-on" : ""}
              onClick={() => {
                setSelectedId(item.id);
                window.history.replaceState(null, "", `/lead/${encodeURIComponent(leadToken)}?id=${item.id}`);
                void loadDetail(item.id);
              }}
            >
              {item.jobName} ({item.confirmed} in / {item.out} out / {item.pending} pending)
            </button>
          </div>
        ))}
        <p>
          <button type="button" onClick={() => void refresh()}>
            Refresh now
          </button>
        </p>
      </fieldset>

      <fieldset>
        <legend>New callout</legend>
        <form onSubmit={(event) => void createNew(event)}>
          <label htmlFor="jobName">Job / Show Name</label>
          <input
            id="jobName"
            value={jobName}
            onChange={(e) => setJobName(e.target.value)}
            required
          />
          <label htmlFor="callTime">Date & Call Time</label>
          <input
            id="callTime"
            value={callTime}
            onChange={(e) => setCallTime(e.target.value)}
            required
          />
          <label htmlFor="location">Location</label>
          <input
            id="location"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            required
          />
          <label htmlFor="notes">Notes</label>
          <textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <label htmlFor="crewText">Crew List (one name per line, or comma-separated)</label>
          <textarea
            id="crewText"
            value={crewText}
            onChange={(e) => setCrewText(e.target.value)}
          />
          <p>
            <button type="submit" disabled={busy}>
              Create callout
            </button>
          </p>
        </form>
      </fieldset>

      {detail ? (
        <>
          <fieldset>
            <legend>This callout</legend>
            <p>
              <b>{detail.jobName}</b>
            </p>
            <p>When: {detail.callTime}</p>
            <p>Where: {detail.location}</p>
            {detail.notes ? <p>Notes: {detail.notes}</p> : null}
            <p className="tiny">
              Crew link: <a href={`/c/${detail.id}`}>{groupLink || `/c/${detail.id}`}</a>
            </p>
          </fieldset>

          <div className="counts">
            <span className="in">Confirmed: {counts.confirmed}</span>
            <span className="out">Out: {counts.out}</span>
            <span className="pending">Pending: {counts.pending}</span>
            <span>Total: {counts.total}</span>
          </div>

          <p>
            <button
              type="button"
              className={filter === "all" ? "chip-on" : ""}
              onClick={() => setFilter("all")}
            >
              All
            </button>
            <button
              type="button"
              className={filter === "in" ? "chip-on" : ""}
              onClick={() => setFilter("in")}
            >
              In
            </button>
            <button
              type="button"
              className={filter === "out" ? "chip-on" : ""}
              onClick={() => setFilter("out")}
            >
              Out
            </button>
            <button
              type="button"
              className={filter === "pending" ? "chip-on" : ""}
              onClick={() => setFilter("pending")}
            >
              Pending
            </button>
          </p>

          <div className="roster">
            {visible.map((member) => (
              <div key={member.id} className={`person ${member.status}`}>
                <p>
                  <b>{member.name}</b>{" "}
                  <span className="pill">{statusLabel(member.status)}</span>
                </p>
                {member.note ? <p>{member.note}</p> : null}
                {member.repliedAt ? <p className="tiny">{formatWhen(member.repliedAt)}</p> : null}
                <p>
                  <button type="button" onClick={() => cycleStatus(member)}>
                    Toggle
                  </button>
                  <button type="button" onClick={() => void setStatus(member, "in")}>
                    In
                  </button>
                  <button type="button" onClick={() => void setStatus(member, "out")}>
                    Out
                  </button>
                  <button type="button" onClick={() => void setStatus(member, "pending")}>
                    Pend
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void flashCopy("Personal link", `${origin}/c/${detail.id}?m=${member.token}`)
                    }
                  >
                    Copy Personal Link
                  </button>
                  <button type="button" onClick={() => void removePerson(member)}>
                    Remove
                  </button>
                </p>
              </div>
            ))}
          </div>

          <form onSubmit={(event) => void addPerson(event)}>
            <label htmlFor="addName">Add a person</label>
            <input
              id="addName"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
            />
            <p>
              <button type="submit" disabled={busy}>
                Add
              </button>
            </p>
          </form>

          <fieldset>
            <legend>Share Crew Link</legend>
            <p>
              <button type="button" onClick={() => void flashCopy("Group link", groupLink)}>
                Copy Group Link
              </button>
              <button
                type="button"
                onClick={() => void flashCopy("Ready-to-text message", shareMessage())}
              >
                Copy Ready-to-Text Message
              </button>
              <a
                className="btn"
                href={`sms:?&body=${encodeURIComponent(shareMessage())}`}
              >
                Open in SMS
              </a>
              <button
                type="button"
                onClick={() =>
                  void flashCopy(
                    "Pending names",
                    pendingNames.length ? pendingNames.join("\n") : "(nobody pending)",
                  )
                }
              >
                Copy Pending Names
              </button>
            </p>
            <label htmlFor="sharePreview">Message preview</label>
            <textarea id="sharePreview" readOnly value={shareMessage()} />
          </fieldset>
        </>
      ) : (
        <p>Loading board…</p>
      )}
    </main>
  );
}
