"use client";

import { FormEvent, useState } from "react";

export function LeadEntry() {
  const [token, setToken] = useState("");
  const [visible, setVisible] = useState(false);

  function openBoard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = token.trim();
    if (!value) return;
    window.location.assign(`/lead/${encodeURIComponent(value)}`);
  }

  return (
    <form className="lead-entry" onSubmit={openBoard}>
      <label htmlFor="lead-token">Lead passphrase</label>
      <div className="lead-pass-row">
        <input
          id="lead-token"
          name="lead-token"
          type={visible ? "text" : "password"}
          value={token}
          onChange={(event) => setToken(event.target.value)}
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          inputMode="text"
          placeholder="Enter your lead passphrase"
        />
        <button
          type="button"
          className="btn-ghost"
          onClick={() => setVisible((open) => !open)}
          aria-pressed={visible}
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      <button className="btn-primary" type="submit" disabled={!token.trim()}>
        Open Lead Board
      </button>
    </form>
  );
}
