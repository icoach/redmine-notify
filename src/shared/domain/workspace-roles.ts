import type { IssueRole, RedmineInstance } from './types';

const ALL_ROLES: IssueRole[] = ['assigned', 'reported', 'watched'];

export function isTabEnabled(instance: RedmineInstance, role: IssueRole): boolean {
  return instance.roles.find((entry) => entry.role === role)?.enabled ?? false;
}

export function isNotificationSource(instance: RedmineInstance, role: IssueRole): boolean {
  if (role === 'assigned') return instance.notifications.assigned;
  if (role === 'watched') return instance.notifications.watched;
  return false;
}

export function getEnabledTabRoles(instance: RedmineInstance): IssueRole[] {
  return ALL_ROLES.filter((role) => isTabEnabled(instance, role));
}

export function getRolesToPoll(instance: RedmineInstance): IssueRole[] {
  const roles = new Set<IssueRole>();
  for (const role of getEnabledTabRoles(instance)) roles.add(role);
  if (instance.notifications.assigned) roles.add('assigned');
  if (instance.notifications.watched) roles.add('watched');
  return ALL_ROLES.filter((role) => roles.has(role));
}

export function preferNotificationSourceRole(
  instance: RedmineInstance,
  existingRole: IssueRole,
  candidateRole: IssueRole,
): IssueRole {
  const existingIsSource = isNotificationSource(instance, existingRole);
  const candidateIsSource = isNotificationSource(instance, candidateRole);
  if (!existingIsSource && candidateIsSource) return candidateRole;
  return existingRole;
}

export function filterNotificationActivities<T extends { role: IssueRole }>(
  instance: RedmineInstance,
  activities: T[],
): T[] {
  return activities.filter((entry) => isNotificationSource(instance, entry.role));
}
