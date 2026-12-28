import { sql } from "./db";
import { newId, newToken } from "./ids";
import { LIMITS, parseCrewList } from "./limits";
import type {
  Callout,
  CalloutDetail,
  CalloutSummary,
  Member,
  MemberStatus,
  PublicCallout,
  PublicMember,
} from "./types";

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
  role: string | null;
  phone: string | null;
  status: string;
  note: string;
  replied_at: Date | string | null;
  token: string | null;
};

type SummaryRow = CalloutRow & {
  confirmed: string | number;
  late_count: string | number;
  out_count: string | number;
  pending: string | number;
  total: string | number;
};

const MEMBER_COLUMNS =
  "id, callout_id, name, role, phone, status, note, replied_at, token";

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

function asStatus(value: string): MemberStatus {
  if (value === "in" || value === "late" || value === "out") return value;
  return "pending";
}

function mapMember(row: MemberRow): Member {
  return {
    id: row.id,
    calloutId: row.callout_id,
    name: row.name,
    role: row.role ?? "",
    phone: row.phone ?? "",
    status: asStatus(row.status),
    note: row.note,
    repliedAt: iso(row.replied_at),
    token: row.token ?? "",
  };
}

function mapPublicMember(row: MemberRow): PublicMember {
  const member = mapMember(row);
  return {
    name: member.name,
    role: member.role,
    status: member.status,
    note: member.note,
    repliedAt: member.repliedAt,
  };
}

function num(value: string | number): number {
  return typeof value === "number" ? value : Number(value) || 0;
}

async function ensureMemberTokens(): Promise<void> {
  const missing = await sql<{ id: string }>(
    `select id from members where token is null or token = ''`,
  );
  for (const row of missing) {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        await sql(
          `update members set token = $1 where id = $2 and (token is null or token = '')`,
          [newToken(), row.id],
        );
        break;
      } catch {
        // Unique collision is rare; try another token.
      }
    }
  }
}

export async function listCallouts(): Promise<CalloutSummary[]> {
  const rows = await sql<SummaryRow>(
    `select
        c.id, c.job_name, c.call_time, c.location, c.notes, c.created_at,
        count(m.id) filter (where m.status = 'in') as confirmed,
        count(m.id) filter (where m.status = 'late') as late_count,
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
    late: num(row.late_count),
    out: num(row.out_count),
    pending: num(row.pending),
    total: num(row.total),
  }));
}

export async function getCallout(id: string): Promise<CalloutDetail | null> {
  await ensureMemberTokens();
  const rows = await sql<CalloutRow>(
    `select id, job_name, call_time, location, notes, created_at
     from callouts where id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  const members = await sql<MemberRow>(
    `select ${MEMBER_COLUMNS}
     from members where callout_id = $1
     order by created_at asc, name asc`,
    [id],
  );
  return { ...mapCallout(row), members: members.map(mapMember) };
}

export async function getPublicCallout(
  id: string,
  memberToken: string,
): Promise<PublicCallout | null> {
  await ensureMemberTokens();
  const rows = await sql<CalloutRow>(
    `select id, job_name, call_time, location, notes, created_at
     from callouts where id = $1`,
    [id],
  );
  const row = rows[0];
  if (!row) return null;
  let me: PublicMember | null = null;
  if (memberToken) {
    const members = await sql<MemberRow>(
      `select ${MEMBER_COLUMNS}
       from members where callout_id = $1 and token = $2
       limit 1`,
      [id, memberToken],
    );
    if (members[0]) me = mapPublicMember(members[0]);
  }
  return { ...mapCallout(row), me };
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
      `insert into members (id, callout_id, name, status, token) values ($1, $2, $3, 'pending', $4)`,
      [newId(10), id, name, newToken()],
    );
  }
  const created = await getCallout(id);
  if (!created) throw new Error("Callout was not saved");
  return created;
}

export async function updateCallout(
  id: string,
  input: { jobName: string; callTime: string; location: string; notes: string },
): Promise<CalloutDetail | null> {
  const rows = await sql<{ id: string }>(
    `update callouts
     set job_name = $2, call_time = $3, location = $4, notes = $5
     where id = $1
     returning id`,
    [id, input.jobName, input.callTime, input.location, input.notes],
  );
  if (!rows[0]) return null;
  return getCallout(id);
}

export async function addMember(
  calloutId: string,
  input: { name: string; role?: string; phone?: string },
): Promise<Member> {
  await ensureMemberTokens();
  const name = input.name;
  const role = input.role ?? "";
  const phone = input.phone ?? "";
  const existing = await sql<MemberRow>(
    `select ${MEMBER_COLUMNS}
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
    `insert into members (id, callout_id, name, role, phone, status, token)
     values ($1, $2, $3, $4, $5, 'pending', $6)`,
    [id, calloutId, name, role, phone, newToken()],
  );
  const rows = await sql<MemberRow>(
    `select ${MEMBER_COLUMNS} from members where id = $1`,
    [id],
  );
  if (!rows[0]) throw new Error("Member was not saved");
  return mapMember(rows[0]);
}

export async function updateMember(input: {
  calloutId: string;
  memberId: string;
  name: string;
  role: string;
  phone: string;
}): Promise<Member | null> {
  const rows = await sql<MemberRow>(
    `update members
     set name = $3, role = $4, phone = $5
     where id = $1 and callout_id = $2
     returning ${MEMBER_COLUMNS}`,
    [input.memberId, input.calloutId, input.name, input.role, input.phone],
  );
  return rows[0] ? mapMember(rows[0]) : null;
}

export async function findMemberByName(calloutId: string, name: string): Promise<Member | null> {
  await ensureMemberTokens();
  const rows = await sql<MemberRow>(
    `select ${MEMBER_COLUMNS}
     from members
     where callout_id = $1 and lower(name) = lower($2)
     limit 1`,
    [calloutId, name],
  );
  return rows[0] ? mapMember(rows[0]) : null;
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
     returning ${MEMBER_COLUMNS}`,
    [input.memberId, input.calloutId, input.status, note],
  );
  return rows[0] ? mapMember(rows[0]) : null;
}

export async function rsvpWithToken(input: {
  calloutId: string;
  token: string;
  status: MemberStatus;
  note: string;
}): Promise<Member | null> {
  await ensureMemberTokens();
  const rows = await sql<MemberRow>(
    `select ${MEMBER_COLUMNS}
     from members where callout_id = $1 and token = $2
     limit 1`,
    [input.calloutId, input.token],
  );
  if (!rows[0]) return null;
  return setMemberStatus({
    calloutId: input.calloutId,
    memberId: rows[0].id,
    status: input.status,
    note: input.note,
  });
}

export async function rsvpWalkUp(input: {
  calloutId: string;
  name: string;
  status: MemberStatus;
  note: string;
}): Promise<Member> {
  const existing = await findMemberByName(input.calloutId, input.name);
  if (existing) {
    throw new Error("Use your private check-in link");
  }
  const member = await addMember(input.calloutId, { name: input.name });
  const updated = await setMemberStatus({
    calloutId: input.calloutId,
    memberId: member.id,
    status: input.status,
    note: input.note,
  });
  if (!updated) throw new Error("Could not save reply");
  return updated;
}
