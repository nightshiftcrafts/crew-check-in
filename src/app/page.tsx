import { LeadEntry } from "./lead-entry";

export default function Home() {
  return (
    <main>
      <div className="brand">
        <div>
          <p className="eyebrow">Field crew</p>
          <h1>Crew Check-In</h1>
        </div>
      </div>
      <p className="muted">Confirm callouts from a private check-in link. Leads manage the board from their private lead link.</p>
      <div className="home-grid">
        <section className="card">
          <h2>Crew</h2>
          <p>Use the private check-in link your lead texted you.</p>
        </section>
        <section className="card">
          <h2>Lead</h2>
          <p>Enter your lead passphrase to open the board on this phone.</p>
          <LeadEntry />
        </section>
      </div>
    </main>
  );
}
