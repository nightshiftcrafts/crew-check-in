import { sql } from "./db";
import { newId, newToken } from "./ids";
import { LIMITS, parseCrewList } from "./limits";
import type {
  Callout,
  CalloutDetail,
  CalloutSummary,
  CalloutTemplate,
  CrewDraft,
  Member,
  MemberStatus,
  PublicCallout,
  PublicMember,
  RosterPerson,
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
  eta: string | null;
  replied_at: Date | string | null;
  token: string | null;
};

type RosterRow = {
  id: string;
  name: string;
  role: string | null;
  phone: string | null;
};

type TemplateRow = {
  id: string;
  name: string;
  job_name: string;
  call_time: string;
  location: string;
  notes: string;
  crew_json: string;
};

type SummaryRow = CalloutRow & {
  confirmed: string | number;
  late_count: string | number;
  out_count: string | number;
  pending: string | number;
  total: string | number;
};

const MEMBER_COLUMNS =
  "id, callout_id, name, role, phone, status, note, eta, replied_at, token";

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
    eta: row.eta ?? "",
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
    eta: member.eta,
    repliedAt: member.repliedAt,
  };
}

function mapRoster(row: RosterRow): RosterPerson {
  return {
    id: row.id,
    name: row.name,
    role: row.role ?? "",
    phone: row.phone ?? "",
  };
}

function parseCrewJson(raw: string): CrewDraft[] {
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => {
        if (!item || typeof item !== "object") return null;
        const row = item as Record<string, unknown>;
        const name = typeof row.name === "string" ? row.name.trim() : "";
        if (!name) return null;
        return {
          name,
          role: typeof row.role === "string" ? row.role : "",
          phone: typeof row.phone === "string" ? row.phone : "",
        };
      })
      .filter((item): item is CrewDraft => item !== null);
  } catch {
    return [];
  }
}

function mapTemplate(row: TemplateRow): CalloutTemplate {
  return {
    id: row.id,
    name: row.name,
    jobName: row.job_name,
    callTime: row.call_time,
    location: row.location,
    notes: row.notes,
    crew: parseCrewJson(row.crew_json),
  };
}

function mergeCrew(crew: CrewDraft[], crewText: string): CrewDraft[] {
  const seen = new Set<string>();
  const merged: CrewDraft[] = [];
  for (const person of crew) {
    const name = person.name.trim().slice(0, LIMITS.memberName);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({
      name,
      role: (person.role ?? "").trim().slice(0, LIMITS.memberRole),
      phone: (person.phone ?? "").trim().slice(0, LIMITS.memberPhone),
    });
  }
  for (const name of parseCrewList(crewText)) {
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push({ name, role: "", phone: "" });
  }
  return merged.slice(0, LIMITS.maxMembers);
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
  crew?: CrewDraft[];
}): Promise<CalloutDetail> {
  const countRows = await sql<{ n: string | number }>("select count(*) as n from callouts");
  if (num(countRows[0]?.n ?? 0) >= LIMITS.maxCallouts) {
    throw new Error("Too many callouts");
  }
  const crew = mergeCrew(input.crew ?? [], input.crewText);
  const id = newId(8);
  await sql(
    `insert into callouts (id, job_name, call_time, location, notes)
     values ($1, $2, $3, $4, $5)`,
    [id, input.jobName, input.callTime, input.location, input.notes],
  );
  for (const person of crew) {
    await sql(
      `insert into members (id, callout_id, name, role, phone, status, token)
       values ($1, $2, $3, $4, $5, 'pending', $6)`,
      [newId(10), id, person.name, person.role, person.phone, newToken()],
    );
  }
  const created = await getCallout(id);
  if (!created) throw new Error("Callout was not saved");
  return created;
}

export async function duplicateCallout(id: string): Promise<CalloutDetail | null> {
  const source = await getCallout(id);
  if (!source) return null;
  return createCallout({
    jobName: source.jobName,
    callTime: source.callTime,
    location: source.location,
    notes: source.notes,
    crewText: "",
    crew: source.members.map((member) => ({
      name: member.name,
      role: member.role,
      phone: member.phone,
    })),
  });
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
  eta?: string;
}): Promise<Member | null> {
  const note = input.note ?? null;
  const eta = input.status === "late" ? (input.eta ?? null) : "";
  const rows = await sql<MemberRow>(
    `update members
     set status = $3,
         note = case when $4::text is null then note else $4 end,
         eta = case
           when $3 <> 'late' then ''
           when $5::text is null then eta
           else $5
         end,
         replied_at = case when $3 = 'pending' then null else now() end
     where id = $1 and callout_id = $2
     returning ${MEMBER_COLUMNS}`,
    [input.memberId, input.calloutId, input.status, note, eta],
  );
  return rows[0] ? mapMember(rows[0]) : null;
}

export async function rsvpWithToken(input: {
  calloutId: string;
  token: string;
  status: MemberStatus;
  note: string;
  eta: string;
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
    eta: input.eta,
  });
}

export async function rsvpWalkUp(input: {
  calloutId: string;
  name: string;
  status: MemberStatus;
  note: string;
  eta: string;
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
    eta: input.eta,
  });
  if (!updated) throw new Error("Could not save reply");
  return updated;
}

export async function listRoster(): Promise<RosterPerson[]> {
  const rows = await sql<RosterRow>(
    `select id, name, role, phone from crew_roster order by lower(name) asc`,
  );
  return rows.map(mapRoster);
}

export async function saveRosterPerson(input: CrewDraft & { id?: string }): Promise<RosterPerson> {
  const name = input.name.trim();
  const role = input.role.trim();
  const phone = input.phone.trim();
  if (input.id) {
    const rows = await sql<RosterRow>(
      `update crew_roster
       set name = $2, role = $3, phone = $4, updated_at = now()
       where id = $1
       returning id, name, role, phone`,
      [input.id, name, role, phone],
    );
    if (!rows[0]) throw new Error("Not found");
    return mapRoster(rows[0]);
  }

  const existing = await sql<RosterRow>(
    `select id, name, role, phone from crew_roster where lower(name) = lower($1) limit 1`,
    [name],
  );
  if (existing[0]) {
    const rows = await sql<RosterRow>(
      `update crew_roster
       set name = $2, role = $3, phone = $4, updated_at = now()
       where id = $1
       returning id, name, role, phone`,
      [existing[0].id, name, role, phone],
    );
    if (!rows[0]) throw new Error("Crew member was not saved");
    return mapRoster(rows[0]);
  }

  const countRows = await sql<{ n: string | number }>("select count(*) as n from crew_roster");
  if (num(countRows[0]?.n ?? 0) >= LIMITS.maxRoster) {
    throw new Error("Saved crew is full");
  }
  const id = newId(10);
  await sql(
    `insert into crew_roster (id, name, role, phone) values ($1, $2, $3, $4)`,
    [id, name, role, phone],
  );
  const rows = await sql<RosterRow>(
    `select id, name, role, phone from crew_roster where id = $1`,
    [id],
  );
  if (!rows[0]) throw new Error("Crew member was not saved");
  return mapRoster(rows[0]);
}

export async function removeRosterPerson(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `delete from crew_roster where id = $1 returning id`,
    [id],
  );
  return rows.length > 0;
}

export async function listTemplates(): Promise<CalloutTemplate[]> {
  const rows = await sql<TemplateRow>(
    `select id, name, job_name, call_time, location, notes, crew_json
     from callout_templates
     order by created_at desc`,
  );
  return rows.map(mapTemplate);
}

export async function saveTemplate(input: {
  id?: string;
  name: string;
  jobName: string;
  callTime: string;
  location: string;
  notes: string;
  crew: CrewDraft[];
}): Promise<CalloutTemplate> {
  const crewJson = JSON.stringify(mergeCrew(input.crew, ""));
  if (input.id) {
    const rows = await sql<TemplateRow>(
      `update callout_templates
       set name = $2, job_name = $3, call_time = $4, location = $5, notes = $6, crew_json = $7
       where id = $1
       returning id, name, job_name, call_time, location, notes, crew_json`,
      [input.id, input.name, input.jobName, input.callTime, input.location, input.notes, crewJson],
    );
    if (!rows[0]) throw new Error("Not found");
    return mapTemplate(rows[0]);
  }
  const countRows = await sql<{ n: string | number }>("select count(*) as n from callout_templates");
  if (num(countRows[0]?.n ?? 0) >= LIMITS.maxTemplates) {
    throw new Error("Too many templates");
  }
  const id = newId(10);
  await sql(
    `insert into callout_templates (id, name, job_name, call_time, location, notes, crew_json)
     values ($1, $2, $3, $4, $5, $6, $7)`,
    [id, input.name, input.jobName, input.callTime, input.location, input.notes, crewJson],
  );
  const rows = await sql<TemplateRow>(
    `select id, name, job_name, call_time, location, notes, crew_json
     from callout_templates where id = $1`,
    [id],
  );
  if (!rows[0]) throw new Error("Template was not saved");
  return mapTemplate(rows[0]);
}

export async function removeTemplate(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `delete from callout_templates where id = $1 returning id`,
    [id],
  );
  return rows.length > 0;
}
