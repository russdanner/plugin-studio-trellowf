import { get } from '@craftercms/studio-ui/utils/ajax';
import { PLUGIN_SERVICE_BASE } from './workflowApi';

export type AuditTargetType = 'workflow' | 'package' | 'task';

export type AuditOperation =
  | 'task_created'
  | 'task_modified'
  | 'package_created'
  | 'package_step_changed';

export interface AuditLogEntry {
  id: string;
  siteId: string;
  userId?: number;
  username: string;
  operation: AuditOperation | string;
  targetType: AuditTargetType | string;
  targetId: string;
  note?: string;
  createdOn: string;
}

export interface AuditLogSearchResult {
  entries: AuditLogEntry[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface AuditLogSearchParams {
  username?: string;
  operation?: string;
  targetType?: string;
  targetId?: string;
  q?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

export function searchAuditLog(siteId: string, params: AuditLogSearchParams = {}) {
  const query = new URLSearchParams({ siteId });
  if (params.username) {
    query.set('username', params.username);
  }
  if (params.operation) {
    query.set('operation', params.operation);
  }
  if (params.targetType) {
    query.set('targetType', params.targetType);
  }
  if (params.targetId) {
    query.set('targetId', params.targetId);
  }
  if (params.q) {
    query.set('q', params.q);
  }
  if (params.from) {
    query.set('from', params.from);
  }
  if (params.to) {
    query.set('to', params.to);
  }
  if (params.page != null) {
    query.set('page', String(params.page));
  }
  if (params.pageSize != null) {
    query.set('pageSize', String(params.pageSize));
  }
  return get(`${PLUGIN_SERVICE_BASE}/audit/list.json?${query.toString()}`);
}
