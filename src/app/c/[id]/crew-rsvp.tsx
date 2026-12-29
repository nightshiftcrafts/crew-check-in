"use client";

import { useEffect, useState } from "react";
import { StatusPill } from "../../status-pill";
import { LATE_ETAS, formatCheckInStamp } from "@/lib/board-format";
import { statusLabel } from "@/lib/status";
import type { PublicCallout, PublicMember } from "@/lib/types";

function formatWhen(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

export function CrewRsvp({ calloutId, memberToken }: { calloutId: string; memberToken: string }) {
  const [detail, setDetail] = useState<PublicCallout | null>(null);
  const [error, setError] = useState("");
  const [token, setToken] = useState(memberToken);
  const [typedName, setTypedName] = useState("");
  const [note, setNote] = useState("");
  const [eta, setEta] = useState("");
  const [lateOpen, setLateOpen] = useState(false);
  const [saved, setSaved] = useState<PublicMember | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [privateLink, setPrivateLink] = useState("");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const query = memberToken ? `?m=${encodeURIComponent(memberToken)}` : "";
        const res = await fetch(`/api/callouts/${calloutId}${query}`, { cache: "no-store" });
        const data = (await res.json()) as { callout?: PublicCallout; error?: string };
        if (!res.ok || !data.callout) throw new Error(data.error || "Callout not found");
        if (cancelled) return;
        setDetail(data.callout);
        if (data.callout.me) {
          setNote(data.callout.me.note);
          setEta(data.callout.me.eta);
          if (data.callout.me.status !== "pending") {
            setSaved(data.callout.me);
          }
        }
        setError("");
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Could not load");
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [calloutId, memberToken]);

  async function submit(status: "in" | "late" | "out") {
    if (!detail) return;
    const name = typedName.trim();
    if (!token && !name) {
      setError("Use your private check-in link, or type your name if you are not on the list.");
      return;
    }
    if (status === "late" && !lateOpen) {
      setLateOpen(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/callouts/${detail.id}/rsvp`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          token: token || undefined,
          name: token ? undefined : name,
          status,
          note: note.trim(),
          eta: status === "late" ? eta : "",
        }),
      });
      const data = (await res.json()) as { member?: PublicMember; token?: string; error?: string };
      if (!res.ok || !data.member) throw new Error(data.error || "Could not save");
      setSaved(data.member);
      setEditing(false);
      setLateOpen(false);
      if (data.token) {
        setToken(data.token);
        const next = `${window.location.origin}/c/${detail.id}?m=${encodeURIComponent(data.token)}`;
        setPrivateLink(next);
        window.history.replaceState(null, "", `/c/${detail.id}?m=${encodeURIComponent(data.token)}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save");
    } finally {
      setBusy(false);
    }
  }

  if (error && !detail) {
    return (
      <main>
        <p className="eyebrow">Field crew</p>
        <h1>Crew Check-In</h1>
        <section className="card">
          <p className="err">{error}</p>
        </section>
      </main>
    );
  }

  if (!detail) {
    return (
      <main>
        <p className="eyebrow">Field crew</p>
        <h1>Crew Check-In</h1>
        <p className="muted">Loading…</p>
      </main>
    );
  }

  const showForm = !saved || editing;
  const me = saved ?? detail.me;

  return (
    <main>
      <div className="brand">
        <div>
          <p className="eyebrow">Field crew</p>
          <h1>Crew Check-In</h1>
        </div>
      </div>

      <section className="card">
        <h2>{detail.jobName}</h2>
        <p className="muted">{detail.callTime}</p>
        <p>{detail.location}</p>
        {detail.notes ? <p className="tiny">{detail.notes}</p> : null}
        {me ? (
          <p>
            Checking in as <b>{me.name}</b>
            {me.role ? <span className="muted"> · {me.role}</span> : null}
          </p>
        ) : null}
      </section>

      {error ? <p className="err">{error}</p> : null}

      {!showForm && saved ? (
        <section className="card">
          <StatusPill status={saved.status} />
          <p className="checkin-stamp">{formatCheckInStamp(saved.status, saved.repliedAt)}</p>
          <p style={{ marginTop: 12 }}>
            {saved.name}: <b>{statusLabel(saved.status)}</b>
          </p>
          {saved.status === "late" && saved.eta ? <p className="late-banner">ETA {saved.eta}</p> : null}
          {saved.note ? <p>Note: {saved.note}</p> : null}
          {saved.repliedAt ? <p className="tiny">Recorded {formatWhen(saved.repliedAt)}</p> : null}
          <p className="ok">Saved. You can update this if plans change.</p>
          {privateLink ? (
            <p className="tiny">
              Save your private check-in link: <a href={privateLink}>{privateLink}</a>
            </p>
          ) : null}
          <button type="button" className="btn-primary" onClick={() => setEditing(true)}>
            Update response
          </button>
        </section>
      ) : (
        <section className="card stack">
          {token && me ? (
            <p className="muted">Tap a response for this callout.</p>
          ) : (
            <>
              <p>Open the private check-in link your lead sent you. This shared page cannot change someone else&apos;s reply.</p>
              <label htmlFor="typedName">Not on the list? Type your name</label>
              <input
                id="typedName"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
              />
            </>
          )}

          {token || typedName.trim() ? (
            <>
              <button
                type="button"
                className="big big-in"
                disabled={busy}
                onClick={() => void submit("in")}
              >
                Confirm / I&apos;m In
              </button>
              <button
                type="button"
                className="big big-late"
                disabled={busy}
                onClick={() => void submit("late")}
              >
                Running Late
              </button>
              {lateOpen ? (
                <div className="stack">
                  <p className="tiny">Quick ETA</p>
                  <div className="eta">
                    {LATE_ETAS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        className={eta === chip ? "chip-on" : "chip"}
                        onClick={() => setEta(chip)}
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                  <label htmlFor="lateNote">Optional note</label>
                  <input
                    id="lateNote"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Stuck in traffic, parking, etc."
                  />
                  <button
                    type="button"
                    className="btn-primary btn-late"
                    disabled={busy}
                    onClick={() => void submit("late")}
                  >
                    Save Running Late
                  </button>
                </div>
              ) : null}
              <button
                type="button"
                className="big big-out"
                disabled={busy}
                onClick={() => void submit("out")}
              >
                Can&apos;t Make It
              </button>
              {!lateOpen ? (
                <>
                  <label htmlFor="note">Optional note</label>
                  <input
                    id="note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Gate code, delay reason, etc."
                  />
                </>
              ) : null}
            </>
          ) : null}
        </section>
      )}
    </main>
  );
}
