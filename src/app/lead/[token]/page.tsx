import { leadTokenMatches } from "@/lib/lead-auth";
import { LeadBoard } from "../../lead-board";

export const dynamic = "force-dynamic";

export default async function LeadPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const ok = await leadTokenMatches(decodeURIComponent(token));
  if (!ok) {
    return (
      <main>
        <p className="eyebrow">Field crew</p>
        <h1>Crew Check-In</h1>
        <section className="card">
          <p className="err">This lead link is not valid.</p>
        </section>
      </main>
    );
  }
  return <LeadBoard leadToken={decodeURIComponent(token)} />;
}
