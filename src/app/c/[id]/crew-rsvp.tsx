"use client";

import { useEffect, useState } from "react";
import type { MemberStatus, PublicCallout, PublicMember } from "@/lib/types";

function statusLabel(status: MemberStatus): string {
  if (status === "in") return "I'm In";
  if (status === "out") return "Can't Make It";
  return "Pending";
}

export function CrewRsvp({ calloutId, memberToken }: { calloutId: string; memberToken: string }) {
  const [detail, setDetail] = useState<PublicCallout | null>(null);
  const [error, setError] = useState("");
  const [token, setToken] = useState(memberToken);
  const [typedName, setTypedName] = useState("");
  const [note, setNote] = useState("");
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

  async function submit(status: "in" | "out") {
    if (!detail) return;
    const name = typedName.trim();
    if (!token && !name) {
      setError("Use your private check-in link, or type your name if you are not on the list.");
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
          note,
        }),
      });
      const data = (await res.json()) as { member?: PublicMember; token?: string; error?: string };
      if (!res.ok || !data.member) throw new Error(data.error || "Could not save");
      setSaved(data.member);
      setEditing(false);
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
        <h1>Crew Check-In</h1>
        <p className="err">{error}</p>
      </main>
    );
  }

  if (!detail) {
    return (
      <main>
        <h1>Crew Check-In</h1>
        <p>Loading…</p>
      </main>
    );
  }

  const showForm = !saved || editing;
  const me = saved ?? detail.me;

  return (
    <main>
      <h1>Crew Check-In</h1>
      <p className="tiny">v0.1 · use your private check-in link, then I&apos;m In or Can&apos;t Make It</p>

      <fieldset>
        <legend>Callout</legend>
        <p>
          <b>{detail.jobName}</b>
        </p>
        <p>When: {detail.callTime}</p>
        <p>Where: {detail.location}</p>
        {detail.notes ? <p>Notes: {detail.notes}</p> : null}
      </fieldset>

      {error ? <p className="err">{error}</p> : null}

      {!showForm && saved ? (
        <fieldset>
          <legend>Your reply</legend>
          <p>
            {saved.name}: <b>{statusLabel(saved.status)}</b>
          </p>
          {saved.note ? <p>Note: {saved.note}</p> : null}
          <p className={saved.status === "in" ? "ok" : "err"}>Saved. You can change this if plans change.</p>
          {privateLink ? (
            <p className="tiny">
              Save your private check-in link: <a href={privateLink}>{privateLink}</a>
            </p>
          ) : null}
          <p>
            <button type="button" onClick={() => setEditing(true)}>
              Update my reply
            </button>
          </p>
        </fieldset>
      ) : (
        <>
          <fieldset>
            <legend>Who are you?</legend>
            {token && me ? (
              <p>
                You are checking in as <b>{me.name}</b>.
              </p>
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
          </fieldset>

          {token || typedName.trim() ? (
            <>
              <label htmlFor="note">Optional note, e.g. running 15 min late</label>
              <input id="note" value={note} onChange={(e) => setNote(e.target.value)} />

              <button
                type="button"
                className="big big-in"
                disabled={busy}
                onClick={() => void submit("in")}
              >
                I&apos;m In
              </button>
              <button
                type="button"
                className="big big-out"
                disabled={busy}
                onClick={() => void submit("out")}
              >
                Can&apos;t Make It
              </button>
            </>
          ) : null}
        </>
      )}
    </main>
  );
}
