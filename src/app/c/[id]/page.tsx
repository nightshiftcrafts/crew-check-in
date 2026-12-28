import { CrewRsvp } from "./crew-rsvp";

export default async function CrewPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ m?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  return <CrewRsvp calloutId={id} memberToken={query.m ?? ""} />;
}
