import { sql } from "./db";
import { newId } from "./ids";
import { LIMITS, parseCrewList } from "./limits";
import type { Callout, CalloutDetail, CalloutSummary, Member, MemberStatus } from "./types";

type CalloutRow = {
  id: string;
  job_name: string;
  call_time: string;
  location: string;
  notes: string;
  created_at: Date | string;
};

type MemberRow = {
  id: string;
  callout_id: string;
  name: string;
  status: string;
  note: string;
  replied_at: Date | string | null;
};

type SummaryRow = CalloutRow & {
  confirmed: string | number;
  out_count: string | number;
  pending: string | number;
  total: string | number;
};

function iso(value: Date | string | null): string | null {
  if (value == null) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function mapCallout(row: CalloutRow): Callout {
  return {
    id: row.id,
    jobName: row.job_name,
    callTime: row.call_time,
    location: row.location,
    notes: row.notes,
    createdAt: iso(row.created_at) ?? "",
  };
}

function mapMember(row: MemberRow): Member {
  const status: MemberStatus =
    row.status === "in" || row.status === "out" ? row.status : "pending";
  return {
    id: row.id,
    calloutId: row.callout_id,
    name: row.name,
    status,
    note: row.note,
    repliedAt: iso(row.replied_at),
  };
}

function num(value: string | number): number {
  return typeof value === "number" ? value : Number(value) || 0;
}

export async function listCallouts(): Promise<CalloutSummary[]> {
  const rows = await sql<SummaryRow>(
    `select
        c.id, c.job_name, c.call_time, c.location, c.notes, c.created_at,
        count(m.id) filter (where m.status = 'in') as confirmed,
        count(m.id) filter (where m.status = 'out') as out_count,
        count(m.id) filter (where m.status = 'pending') as pending,
        count(m.id) as total
     from callouts c
     left join members m on m.callout_id = c.id
     group by c.id
     order by c.created_at desc`,
  );
  return rows.map((row) => ({
    ...mapCallout(row),
    confirmed: num(row.confirmed),
    out: num(row.out_count),
    pending: num(row.pending),
    total: num(row.total),
  }));
}

export async function getCallout(id: string): Promise<CalloutDetail | null> {
  const rows = await sql<CalloutRow>(
    `select id, job_name, call_time, location, notes, created_at
     from callouts where id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  const members = await sql<MemberRow>(
    `select id, callout_id, name, status, note, replied_at
     from members where callout_id = $1
     order by created_at asc, name asc`,
    [id],
  );
  return { ...mapCallout(row), members: members.map(mapMember) };
}

export async function createCallout(input: {
  jobName: string;
  callTime: string;
  location: string;
  notes: string;
  crewText: string;
}): Promise<CalloutDetail> {
  const countRows = await sql<{ n: string | number }>("select count(*) as n from callouts");
  if (num(countRows[0]?.n ?? 0) >= LIMITS.maxCallouts) {
    throw new Error("Too many callouts");
  }
  const names = parseCrewList(input.crewText).slice(0, LIMITS.maxMembers);
  const id = newId(8);
  await sql(
    `insert into callouts (id, job_name, call_time, location, notes)
     values ($1, $2, $3, $4, $5)`,
    [id, input.jobName, input.callTime, input.location, input.notes],
  );
  for (const name of names) {
    await sql(
      `insert into members (id, callout_id, name, status) values ($1, $2, $3, 'pending')`,
      [newId(10), id, name],
    );
  }
  const created = await getCallout(id);
  if (!created) throw new Error("Callout was not saved");
  return created;
}

export async function addMember(calloutId: string, name: string): Promise<Member> {
  const existing = await sql<MemberRow>(
    `select id, callout_id, name, status, note, replied_at
     from members
     where callout_id = $1 and lower(name) = lower($2)
     limit 1`,
    [calloutId, name],
  );
  if (existing[0]) return mapMember(existing[0]);

  const countRows = await sql<{ n: string | number }>(
    "select count(*) as n from members where callout_id = $1",
    [calloutId],
  );
  if (num(countRows[0]?.n ?? 0) >= LIMITS.maxMembers) {
    throw new Error("Crew list is full");
  }
  const id = newId(10);
  await sql(
    `insert into members (id, callout_id, name, status) values ($1, $2, $3, 'pending')`,
    [id, calloutId, name],
  );
  const rows = await sql<MemberRow>(
    `select id, callout_id, name, status, note, replied_at from members where id = $1`,
    [id],
  );
  if (!rows[0]) throw new Error("Member was not saved");
  return mapMember(rows[0]);
}

export async function removeMember(calloutId: string, memberId: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `delete from members where id = $1 and callout_id = $2 returning id`,
    [memberId, calloutId],
  );
  return rows.length > 0;
}

export async function setMemberStatus(input: {
  calloutId: string;
  memberId: string;
  status: MemberStatus;
  note?: string;
}): Promise<Member | null> {
  const note = input.note ?? null;
  const rows = await sql<MemberRow>(
    `update members
     set status = $3,
         note = case when $4::text is null then note else $4 end,
         replied_at = case when $3 = 'pending' then null else now() end
     where id = $1 and callout_id = $2
     returning id, callout_id, name, status, note, replied_at`,
    [input.memberId, input.calloutId, input.status, note],
  );
  return rows[0] ? mapMember(rows[0]) : null;
}

export async function rsvp(input: {
  calloutId: string;
  memberId?: string;
  name?: string;
  status: MemberStatus;
  note: string;
}): Promise<Member | null> {
  let memberId = input.memberId ?? "";
  if (!memberId && input.name) {
    const member = await addMember(input.calloutId, input.name);
    memberId = member.id;
  }
  if (!memberId) return null;
  return setMemberStatus({
    calloutId: input.calloutId,
    memberId,
    status: input.status,
    note: input.note,
  });
}
