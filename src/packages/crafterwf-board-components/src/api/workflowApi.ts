import { get } from '@craftercms/studio-ui/utils/ajax';
import CardRecord from '../types/CardRecord';
import { normalizeBoardBackgroundId } from '../colors';

export const PLUGIN_SERVICE_BASE = '/studio/api/2/plugin/script/plugins/org/rd/plugin/crafterwf/crafterwf';

export interface BoardView {
  board: {
    id: string;
    name: string;
    url: null;
    prefs: { backgroundColor?: string; backgroundImage?: string };
  };
  lists: Array<{
    id: string;
    name: string;
    color?: string;
    cards: CardRecord[];
  }>;
}

export interface BoardApiResponse {
  workflow: {
    id: string;
    name: string;
    description?: string;
    backgroundUrl?: string;
    position?: number;
  };
  workflowSteps: Array<{
    id: string;
    name: string;
    position: number;
    color?: string;
    isTerminal?: boolean;
    workflowPackages: Array<{
      id: string;
      title: string;
      description?: string;
      position: number;
      coverColor?: string;
      status: string;
      attachmentCount: number;
      commentCount: number;
    }>;
  }>;
}

export function mapBoardResponse(result: BoardApiResponse): BoardView {
  const bg = result.workflow.backgroundUrl;
  const isImage = bg && /^https?:\/\//i.test(bg);
  return {
    board: {
      id: result.workflow.id,
      name: result.workflow.name,
      url: null,
      prefs: {
        backgroundColor: isImage ? undefined : normalizeBoardBackgroundId(bg),
        backgroundImage: isImage ? bg : undefined
      }
    },
    lists: result.workflowSteps.map((step) => ({
      id: step.id,
      name: step.name,
      color: step.color,
      cards: step.workflowPackages.map((pkg) => ({
        id: pkg.id,
        name: pkg.title,
        desc: pkg.description || '',
        url: null,
        cover: { color: pkg.coverColor || 'blue' },
        badges: {
          attachments: pkg.attachmentCount || 0,
          comments: pkg.commentCount || 0
        }
      }))
    }))
  };
}

export function loadBoard(siteId: string, workflowId?: string) {
  let url = `${PLUGIN_SERVICE_BASE}/workflow/board.json?siteId=${encodeURIComponent(siteId)}`;
  if (workflowId) {
    url += `&workflowId=${encodeURIComponent(workflowId)}`;
  }
  return get(url);
}

export function createPackage(
  siteId: string,
  workflowStepId: string,
  title: string,
  description: string,
  coverColor: string
) {
  const url =
    `${PLUGIN_SERVICE_BASE}/workflow-package/create.json?siteId=${encodeURIComponent(siteId)}` +
    `&workflowStepId=${encodeURIComponent(workflowStepId)}` +
    `&title=${encodeURIComponent(title)}` +
    `&description=${encodeURIComponent(description)}` +
    `&coverColor=${encodeURIComponent(coverColor)}`;
  return get(url);
}

export function movePackage(
  siteId: string,
  workflowPackageId: string,
  workflowStepId: string,
  index: number
) {
  const url =
    `${PLUGIN_SERVICE_BASE}/workflow-package/move.json?siteId=${encodeURIComponent(siteId)}` +
    `&workflowPackageId=${encodeURIComponent(workflowPackageId)}` +
    `&workflowStepId=${encodeURIComponent(workflowStepId)}` +
    `&index=${index}`;
  return get(url);
}

export function archivePackage(siteId: string, workflowPackageId: string) {
  const url =
    `${PLUGIN_SERVICE_BASE}/workflow-package/archive.json?siteId=${encodeURIComponent(siteId)}` +
    `&workflowPackageId=${encodeURIComponent(workflowPackageId)}`;
  return get(url);
}

export function getWorkflowPackage(siteId: string, workflowPackageId: string) {
  const url =
    `${PLUGIN_SERVICE_BASE}/workflow-package/get.json?siteId=${encodeURIComponent(siteId)}` +
    `&workflowPackageId=${encodeURIComponent(workflowPackageId)}`;
  return get(url);
}

export function loadPackageDetails(siteId: string, workflowPackageId: string, server: string) {
  const url =
    `${PLUGIN_SERVICE_BASE}/workflow-package/details.json?siteId=${encodeURIComponent(siteId)}` +
    `&workflowPackageId=${encodeURIComponent(workflowPackageId)}` +
    `&server=${encodeURIComponent(server)}`;
  return get(url);
}

export function attachContent(
  siteId: string,
  workflowPackageId: string,
  contentPath: string,
  displayName: string,
  server: string
) {
  const resolvedName =
    displayName?.trim() && displayName !== 'undefined' && displayName !== 'null'
      ? displayName.trim()
      : contentPath.split('/').filter(Boolean).pop() || contentPath;

  const url =
    `${PLUGIN_SERVICE_BASE}/workflow-package/attach-content.json?siteId=${encodeURIComponent(siteId)}` +
    `&workflowPackageId=${encodeURIComponent(workflowPackageId)}` +
    `&contentPath=${encodeURIComponent(contentPath)}` +
    `&displayName=${encodeURIComponent(resolvedName)}` +
    `&server=${encodeURIComponent(server)}`;
  return get(url);
}

export function removeAttachment(
  siteId: string,
  workflowPackageId: string,
  attachmentId: string,
  attachmentType: 'content' | 'link' = 'content'
) {
  const url =
    `${PLUGIN_SERVICE_BASE}/workflow-package/remove-attachment.json?siteId=${encodeURIComponent(siteId)}` +
    `&workflowPackageId=${encodeURIComponent(workflowPackageId)}` +
    `&attachmentId=${encodeURIComponent(attachmentId)}` +
    `&attachmentType=${attachmentType}`;
  return get(url);
}

export const COMMENT_TARGET = {
  WORKFLOW_PACKAGE: 'workflow_package',
  CONTENT: 'content'
} as const;

export type CommentTargetType = (typeof COMMENT_TARGET)[keyof typeof COMMENT_TARGET];

export interface WorkflowComment {
  id: string;
  targetId: string;
  targetType: CommentTargetType;
  body: string;
  authorId?: number;
  authorUsername?: string;
  workflowStepId?: string;
  workflowStepName?: string;
  createdOn?: string;
  resolvedOn?: string | null;
  resolved?: boolean;
  archivedOn?: string | null;
  archived?: boolean;
}

/** @deprecated Use WorkflowComment */
export type PackageComment = WorkflowComment;

export interface ContentPackageWithComments {
  workflowPackageId: string;
  title: string;
  coverColor?: string;
  workflowStepId?: string;
  workflowStepName?: string;
  comments: WorkflowComment[];
}

export interface ContentCommentsResult {
  contentPath: string;
  contentComments: WorkflowComment[];
  packages: ContentPackageWithComments[];
}

export function findPackagesByContentPath(
  siteId: string,
  contentPath: string,
  includeResolved = true,
  includeArchived = false
) {
  const url =
    `${PLUGIN_SERVICE_BASE}/workflow-package/packages-by-content.json?siteId=${encodeURIComponent(siteId)}` +
    `&contentPath=${encodeURIComponent(contentPath)}` +
    `&includeResolved=${includeResolved ? 'true' : 'false'}` +
    `&includeArchived=${includeArchived ? 'true' : 'false'}`;
  return get(url);
}

export function listComments(
  siteId: string,
  targetType: CommentTargetType,
  targetId: string,
  includeResolved = true,
  includeArchived = false
) {
  const url =
    `${PLUGIN_SERVICE_BASE}/comment/list.json?siteId=${encodeURIComponent(siteId)}` +
    `&targetType=${encodeURIComponent(targetType)}` +
    `&targetId=${encodeURIComponent(targetId)}` +
    `&includeResolved=${includeResolved ? 'true' : 'false'}` +
    `&includeArchived=${includeArchived ? 'true' : 'false'}`;
  return get(url);
}

export function listPackageComments(
  siteId: string,
  workflowPackageId: string,
  includeResolved = true,
  includeArchived = false
) {
  return listComments(siteId, COMMENT_TARGET.WORKFLOW_PACKAGE, workflowPackageId, includeResolved, includeArchived);
}

export function createComment(
  siteId: string,
  targetType: CommentTargetType,
  targetId: string,
  body: string,
  mentionedUserIds?: number[]
) {
  let url =
    `${PLUGIN_SERVICE_BASE}/comment/create.json?siteId=${encodeURIComponent(siteId)}` +
    `&targetType=${encodeURIComponent(targetType)}` +
    `&targetId=${encodeURIComponent(targetId)}` +
    `&body=${encodeURIComponent(body)}`;
  if (mentionedUserIds?.length) {
    url += `&mentionedUserIds=${mentionedUserIds.join(',')}`;
  }
  return get(url);
}

export function createPackageComment(
  siteId: string,
  workflowPackageId: string,
  body: string,
  mentionedUserIds?: number[]
) {
  return createComment(siteId, COMMENT_TARGET.WORKFLOW_PACKAGE, workflowPackageId, body, mentionedUserIds);
}

export function createContentComment(
  siteId: string,
  contentPath: string,
  body: string,
  mentionedUserIds?: number[]
) {
  return createComment(siteId, COMMENT_TARGET.CONTENT, contentPath, body, mentionedUserIds);
}

export function resolveComment(siteId: string, commentId: string, resolved: boolean) {
  const url =
    `${PLUGIN_SERVICE_BASE}/comment/resolve.json?siteId=${encodeURIComponent(siteId)}` +
    `&commentId=${encodeURIComponent(commentId)}` +
    `&resolved=${resolved ? 'true' : 'false'}`;
  return get(url);
}

export function archiveComment(siteId: string, commentId: string, archived: boolean) {
  const url =
    `${PLUGIN_SERVICE_BASE}/comment/archive.json?siteId=${encodeURIComponent(siteId)}` +
    `&commentId=${encodeURIComponent(commentId)}` +
    `&archived=${archived ? 'true' : 'false'}`;
  return get(url);
}
