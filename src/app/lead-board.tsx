"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { StatusPill } from "./status-pill";
import type { CalloutDetail, CalloutSummary, Member, MemberStatus } from "@/lib/types";

type Filter = "all" | MemberStatus;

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

function smsHref(phone: string, body: string): string {
  const dest = phone.replace(/[^\d+]/g, "");
  return dest ? `sms:${dest}?&body=${encodeURIComponent(body)}` : `sms:?&body=${encodeURIComponent(body)}`;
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
  const [copiedId, setCopiedId] = useState("");
  const [addName, setAddName] = useState("");
  const [addRole, setAddRole] = useState("");
  const [addPhone, setAddPhone] = useState("");
  const [jobName, setJobName] = useState("");
  const [callTime, setCallTime] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [crewText, setCrewText] = useState("");
  const [editJob, setEditJob] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editNotes, setEditNotes] = useState("");
  const [editingCallout, setEditingCallout] = useState(false);
  const [editingMemberId, setEditingMemberId] = useState("");
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("");
  const [editPhone, setEditPhone] = useState("");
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
    setEditJob(data.callout.jobName);
    setEditTime(data.callout.callTime);
    setEditLocation(data.callout.location);
    setEditNotes(data.callout.notes);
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
      late: members.filter((m) => m.status === "late").length,
      out: members.filter((m) => m.status === "out").length,
      pending: members.filter((m) => m.status === "pending").length,
      total: members.length,
    };
  }, [members]);

  const visible = members.filter((m) => (filter === "all" ? true : m.status === filter));
  const progress = counts.total ? Math.round((counts.confirmed / counts.total) * 100) : 0;
  const groupLink = detail && origin ? `${origin}/c/${detail.id}` : "";

  function personalLink(member: Member): string {
    if (!detail || !origin) return "";
    return `${origin}/c/${detail.id}?m=${member.token}`;
  }

  function personalMessage(member: Member): string {
    if (!detail) return "";
    const lines = [
      detail.jobName,
      `When: ${detail.callTime}`,
      `Where: ${detail.location}`,
    ];
    if (detail.notes) lines.push(detail.notes);
    lines.push(`Check in: ${personalLink(member)}`);
    return lines.join("\n");
  }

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

  async function flashCopy(label: string, text: string, id = "") {
    const ok = await copyText(text);
    setFlash(ok ? `${label} copied` : "Copy failed — select the text instead");
    if (ok && id) {
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((current) => (current === id ? "" : current)), 1600);
    }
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

  async function saveCallout(event: React.FormEvent) {
    event.preventDefault();
    if (!detail) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/callouts/${detail.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...leadHeaders },
        body: JSON.stringify({
          jobName: editJob,
          callTime: editTime,
          location: editLocation,
          notes: editNotes,
        }),
      });
      const data = (await res.json()) as { callout?: CalloutDetail; error?: string };
      if (!res.ok || !data.callout) throw new Error(data.error || "Could not update callout");
      setDetail(data.callout);
      setEditingCallout(false);
      await loadList();
      setFlash("Callout updated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update callout");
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
        body: JSON.stringify({ name: addName, role: addRole, phone: addPhone }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not add person");
      setAddName("");
      setAddRole("");
      setAddPhone("");
      await loadDetail(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add person");
    } finally {
      setBusy(false);
    }
  }

  async function saveMember(event: React.FormEvent) {
    event.preventDefault();
    if (!detail || !editingMemberId) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/callouts/${detail.id}/members`, {
        method: "PATCH",
        headers: { "content-type": "application/json", ...leadHeaders },
        body: JSON.stringify({
          memberId: editingMemberId,
          name: editName,
          role: editRole,
          phone: editPhone,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error || "Could not update person");
      setEditingMemberId("");
      await loadDetail(detail.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update person");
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

  return (
    <main className="lead-shell">
      <div className="brand">
        <div>
          <p className="eyebrow">Lead board</p>
          <h1>Crew Check-In</h1>
        </div>
        <button type="button" onClick={() => void refresh()}>
          Refresh
        </button>
      </div>
      <p className="tiny">Keep this lead link private. Crew use their own private check-in links.</p>

      {error ? <p className="err">{error}</p> : null}
      {flash ? <p className="ok">{flash}</p> : null}

      <section className="card">
        <h2>Callouts</h2>
        {callouts.length === 0 ? <p className="muted">No callouts yet.</p> : null}
        <div className="callout-switch">
          {callouts.map((item) => (
            <button
              key={item.id}
              type="button"
              className={item.id === selectedId ? "chip-on" : ""}
              onClick={() => {
                setSelectedId(item.id);
                window.history.replaceState(null, "", `/lead/${encodeURIComponent(leadToken)}?id=${item.id}`);
                void loadDetail(item.id);
              }}
            >
              {item.jobName}
            </button>
          ))}
        </div>
      </section>

      {detail ? (
        <>
          <section className="card">
            <div className="row" style={{ justifyContent: "space-between" }}>
              <h2>{detail.jobName}</h2>
              <button type="button" onClick={() => setEditingCallout((open) => !open)}>
                {editingCallout ? "Close edit" : "Edit callout"}
              </button>
            </div>
            <p className="muted">{detail.callTime}</p>
            <p>{detail.location}</p>
            {detail.notes ? <p className="tiny">{detail.notes}</p> : null}

            <div className="counts">
              <div className="count">
                <span className="tiny">Confirmed</span>
                <b>{counts.confirmed}</b>
              </div>
              <div className="count">
                <span className="tiny">Running Late</span>
                <b>{counts.late}</b>
              </div>
              <div className="count">
                <span className="tiny">Can&apos;t Make It</span>
                <b>{counts.out}</b>
              </div>
              <div className="count">
                <span className="tiny">Pending</span>
                <b>{counts.pending}</b>
              </div>
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-label={`${progress}% confirmed`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
            >
              <span style={{ width: `${progress}%` }} />
            </div>
            <p className="tiny" style={{ marginTop: 8 }}>
              {progress}% confirmed · {counts.total} crew
            </p>
            <p>
              <span className="sms-badge">Manual Links · Carrier SMS not connected</span>
            </p>
            {editingCallout ? (
              <form onSubmit={(event) => void saveCallout(event)}>
                <label htmlFor="editJob">Job / Show Name</label>
                <input id="editJob" value={editJob} onChange={(e) => setEditJob(e.target.value)} required />
                <label htmlFor="editTime">Date & Call Time</label>
                <input id="editTime" value={editTime} onChange={(e) => setEditTime(e.target.value)} required />
                <label htmlFor="editLocation">Location</label>
                <input
                  id="editLocation"
                  value={editLocation}
                  onChange={(e) => setEditLocation(e.target.value)}
                  required
                />
                <label htmlFor="editNotes">Notes</label>
                <textarea id="editNotes" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} />
                <p>
                  <button type="submit" className="btn-primary" disabled={busy}>
                    Save callout
                  </button>
                </p>
              </form>
            ) : null}
          </section>

          <div className="chips" style={{ marginBottom: 12 }}>
            {(["all", "in", "late", "out", "pending"] as Filter[]).map((value) => (
              <button
                key={value}
                type="button"
                className={filter === value ? "chip-on" : ""}
                onClick={() => setFilter(value)}
              >
                {value === "all"
                  ? "All"
                  : value === "in"
                    ? "Confirmed"
                    : value === "late"
                      ? "Running Late"
                      : value === "out"
                        ? "Can't Make It"
                        : "Pending"}
              </button>
            ))}
          </div>

          <div className="roster">
            {visible.map((member) => (
              <article key={member.id} className="person">
                <div className="person-top">
                  <div>
                    <h3>{member.name}</h3>
                    <p className="tiny">
                      {member.role || "Role not set"}
                      {member.phone ? ` · ${member.phone}` : " · No phone"}
                    </p>
                  </div>
                  <StatusPill status={member.status} />
                </div>
                {member.note ? <p>{member.note}</p> : null}
                {member.repliedAt ? <p className="tiny">{formatWhen(member.repliedAt)}</p> : null}
                {editingMemberId === member.id ? (
                  <form onSubmit={(event) => void saveMember(event)}>
                    <label htmlFor={`name-${member.id}`}>Name</label>
                    <input
                      id={`name-${member.id}`}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                    <label htmlFor={`role-${member.id}`}>Role</label>
                    <input id={`role-${member.id}`} value={editRole} onChange={(e) => setEditRole(e.target.value)} />
                    <label htmlFor={`phone-${member.id}`}>Phone</label>
                    <input
                      id={`phone-${member.id}`}
                      value={editPhone}
                      onChange={(e) => setEditPhone(e.target.value)}
                    />
                    <div className="actions">
                      <button type="submit" disabled={busy}>
                        Save crew
                      </button>
                      <button type="button" onClick={() => setEditingMemberId("")}>
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="actions">
                    <button
                      type="button"
                      onClick={() => void flashCopy("Personal link", personalLink(member), member.id)}
                    >
                      {copiedId === member.id ? "Copied" : "Copy Link"}
                    </button>
                    <a className="btn" href={smsHref(member.phone, personalMessage(member))}>
                      Text
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingMemberId(member.id);
                        setEditName(member.name);
                        setEditRole(member.role);
                        setEditPhone(member.phone);
                      }}
                    >
                      Edit
                    </button>
                    <button type="button" onClick={() => void setStatus(member, "in")}>
                      Confirm
                    </button>
                    <button type="button" onClick={() => void setStatus(member, "late")}>
                      Late
                    </button>
                    <button type="button" onClick={() => void setStatus(member, "out")}>
                      Out
                    </button>
                    <button type="button" onClick={() => void setStatus(member, "pending")}>
                      Pending
                    </button>
                    <button type="button" onClick={() => void removePerson(member)}>
                      Remove
                    </button>
                  </div>
                )}
              </article>
            ))}
          </div>

          <section className="card">
            <h2>Add crew</h2>
            <form onSubmit={(event) => void addPerson(event)}>
              <label htmlFor="addName">Name</label>
              <input id="addName" value={addName} onChange={(e) => setAddName(e.target.value)} />
              <label htmlFor="addRole">Role</label>
              <input id="addRole" value={addRole} onChange={(e) => setAddRole(e.target.value)} />
              <label htmlFor="addPhone">Phone</label>
              <input id="addPhone" value={addPhone} onChange={(e) => setAddPhone(e.target.value)} />
              <p>
                <button type="submit" className="btn-primary" disabled={busy}>
                  Add crew
                </button>
              </p>
            </form>
          </section>

          <section className="card">
            <h2>Share links</h2>
            <p className="tiny">
              Group page: <a href={`/c/${detail.id}`}>{groupLink || `/c/${detail.id}`}</a>
            </p>
            <div className="actions">
              <button type="button" onClick={() => void flashCopy("Group link", groupLink, "group")}>
                {copiedId === "group" ? "Copied" : "Copy Group Link"}
              </button>
              <button type="button" onClick={() => void flashCopy("Ready-to-text message", shareMessage(), "share")}>
                {copiedId === "share" ? "Copied" : "Copy message"}
              </button>
            </div>
          </section>
        </>
      ) : (
        <p className="muted">Loading board…</p>
      )}

      <section className="card">
        <h2>New callout</h2>
        <form onSubmit={(event) => void createNew(event)}>
          <label htmlFor="jobName">Job / Show Name</label>
          <input id="jobName" value={jobName} onChange={(e) => setJobName(e.target.value)} required />
          <label htmlFor="callTime">Date & Call Time</label>
          <input id="callTime" value={callTime} onChange={(e) => setCallTime(e.target.value)} required />
          <label htmlFor="location">Location</label>
          <input id="location" value={location} onChange={(e) => setLocation(e.target.value)} required />
          <label htmlFor="notes">Notes</label>
          <textarea id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <label htmlFor="crewText">Crew List (one name per line, or comma-separated)</label>
          <textarea id="crewText" value={crewText} onChange={(e) => setCrewText(e.target.value)} />
          <p>
            <button type="submit" className="btn-primary" disabled={busy}>
              Create callout
            </button>
          </p>
        </form>
      </section>
    </main>
  );
}
