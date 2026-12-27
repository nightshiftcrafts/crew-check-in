export type MemberStatus = "pending" | "in" | "out";

export type Member = {
  id: string;
  calloutId: string;
  name: string;
  status: MemberStatus;
  note: string;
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
  out: number;
  pending: number;
  total: number;
};

export type CalloutDetail = Callout & {
  members: Member[];
};
