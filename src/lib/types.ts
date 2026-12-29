export type MemberStatus = "pending" | "in" | "late" | "out";

export type Member = {
  id: string;
  calloutId: string;
  name: string;
  role: string;
  phone: string;
  status: MemberStatus;
  note: string;
  eta: string;
  repliedAt: string | null;
  token: string;
};

export type PublicMember = {
  name: string;
  role: string;
  status: MemberStatus;
  note: string;
  eta: string;
  repliedAt: string | null;
};

export type Callout = {
  id: string;
  jobName: string;
  callTime: string;
  location: string;
  notes: string;
  createdAt: string;
};

export type CalloutSummary = Callout & {
  confirmed: number;
  late: number;
  out: number;
  pending: number;
  total: number;
};

export type CalloutDetail = Callout & {
  members: Member[];
};

export type PublicCallout = Callout & {
  me: PublicMember | null;
};

export type CrewDraft = {
  name: string;
  role: string;
  phone: string;
};

export type RosterPerson = CrewDraft & {
  id: string;
};

export type CalloutTemplate = {
  id: string;
  name: string;
  jobName: string;
  callTime: string;
  location: string;
  notes: string;
  crew: CrewDraft[];
};
