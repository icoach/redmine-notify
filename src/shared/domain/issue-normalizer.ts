import type { IssueDetail, JournalEntry, NormalizedIssue } from './types';

interface ApiNamedEntity {
  id: number;
  name: string;
}

interface ApiIssue {
  id: number;
  subject: string;
  description?: string;
  project: ApiNamedEntity;
  status: ApiNamedEntity;
  priority: ApiNamedEntity;
  tracker: ApiNamedEntity;
  author: ApiNamedEntity;
  assigned_to?: ApiNamedEntity;
  created_on: string;
  updated_on: string;
  journals?: Array<{
    id: number;
    user: ApiNamedEntity;
    created_on: string;
    notes?: string;
    details?: Array<{
      property: string;
      name: string;
      old_value?: string;
      new_value?: string;
    }>;
  }>;
}

export function normalizeIssue(raw: ApiIssue): NormalizedIssue {
  return {
    id: raw.id,
    subject: raw.subject,
    description: raw.description ?? '',
    project: raw.project,
    status: raw.status,
    priority: raw.priority,
    tracker: raw.tracker,
    author: raw.author,
    assignedTo: raw.assigned_to,
    createdOn: raw.created_on,
    updatedOn: raw.updated_on,
  };
}

export function normalizeIssueDetail(raw: ApiIssue): IssueDetail {
  const journals: JournalEntry[] = (raw.journals ?? []).map((j) => ({
    id: j.id,
    user: j.user,
    createdOn: j.created_on,
    notes: j.notes ?? '',
    details: (j.details ?? []).map((d) => ({
      property: d.property,
      name: d.name,
      oldValue: d.old_value ?? '',
      newValue: d.new_value ?? '',
    })),
  }));

  return {
    ...normalizeIssue(raw),
    journals,
  };
}

export function normalizeIssues(rawIssues: ApiIssue[]): NormalizedIssue[] {
  return rawIssues.map(normalizeIssue);
}
