"use client";

import { useEffect, useMemo, useState } from "react";
import type { CalloutDetail, Member, MemberStatus } from "@/lib/types";

function statusLabel(status: MemberStatus): string {
  if (status === "in") return "I'm In";
  if (status === "out") return "Can't Make It";
  return "Pending";
}

export function CrewRsvp({ calloutId, memberId }: { calloutId: string; memberId: string }) {
  const [detail, setDetail] = useState<CalloutDetail | null>(null);
  const [error, setError] = useState("");
  const [pickedId, setPickedId] = useState(memberId);
  const [typedName, setTypedName] = useState("");
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState<Member | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch(`/api/callouts/${calloutId}`, { cache: "no-store" });
        const data = (await res.json()) as { callout?: CalloutDetail; error?: string };
        if (!res.ok || !data.callout) throw new Error(data.error || "Callout not found");
        if (cancelled) return;
        setDetail(data.callout);
        const me = data.callout.members.find((m) => m.id === memberId);
        if (me) {
          setPickedId(me.id);
          setNote(me.note);
          if (me.status !== "pending") {
            setSaved(me);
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
  }, [calloutId, memberId]);

  const picked = useMemo(
    () => detail?.members.find((m) => m.id === pickedId) ?? null,
    [detail, pickedId],
  );

  async function submit(status: "in" | "out") {
    if (!detail) return;
    const name = typedName.trim();
    if (!pickedId && !name) {
      setError("Pick your name, or type it if you are not on the list.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/callouts/${detail.id}/rsvp`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          memberId: pickedId || undefined,
          name: pickedId ? undefined : name,
          status,
          note,
        }),
      });
      const data = (await res.json()) as { member?: Member; error?: string };
      if (!res.ok || !data.member) throw new Error(data.error || "Could not save");
      setSaved(data.member);
      setPickedId(data.member.id);
      setEditing(false);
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

  return (
    <main>
      <h1>Crew Check-In</h1>
      <p className="tiny">v0.1 · tap your name, then I&apos;m In or Can&apos;t Make It</p>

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
            {memberId && picked ? (
              <p>
                You are checking in as <b>{picked.name}</b>.
              </p>
            ) : (
              <>
                <div className="names">
                  {detail.members.map((member) => (
                    <button
                      key={member.id}
                      type="button"
                      className={pickedId === member.id ? "picked" : ""}
                      onClick={() => {
                        setPickedId(member.id);
                        setTypedName("");
                        setNote(member.note);
                      }}
                    >
                      {member.name}
                      {member.status !== "pending" ? ` (${statusLabel(member.status)})` : ""}
                    </button>
                  ))}
                </div>
                <label htmlFor="typedName">Not on the list? Type your name</label>
                <input
                  id="typedName"
                  value={typedName}
                  onChange={(e) => {
                    setTypedName(e.target.value);
                    if (e.target.value.trim()) setPickedId("");
                  }}
                />
              </>
            )}
          </fieldset>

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
      )}
    </main>
  );
}
