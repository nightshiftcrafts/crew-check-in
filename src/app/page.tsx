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
          <p>Open your private lead link to manage the board.</p>
        </section>
      </div>
    </main>
  );
}
