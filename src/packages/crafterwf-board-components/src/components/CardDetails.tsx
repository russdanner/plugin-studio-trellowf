import * as React from 'react';
import { useMemo } from 'react';

import { Typography, Stack, Divider, Tooltip } from '@mui/material';

import ClearRoundedIcon from '@mui/icons-material/ClearRounded';

import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';

import CardRecord from '../types/CardRecord';
import CardDetailsRecord from '../types/CardDetailsRecord';
import CommentsSection from './comments/CommentsSection';
import PackageTasksSection from './tasks/PackageTasksSection';
import { TaskPriority } from '../api/taskApi';
import { resolveAttachmentDisplayName } from '../utils/attachmentUtils';
import useStudioItemPreview from '../hooks/useStudioItemPreview';

export interface CardDetailsProps {
  card: CardRecord;
  cardDetails: CardDetailsRecord;
  onRemoveAttachment(id: string): void;
  onRemoveContentItem?(path: string): void;
  onAddComment?(body: string, mentionedUserIds?: number[]): void;
  onResolveComment?(commentId: string, resolved: boolean): void;
  onArchiveComment?(commentId: string, archived: boolean): void;
  showArchivedComments?: boolean;
  onShowArchivedCommentsChange?(show: boolean): void;
  onCreateTask?(title: string, priority: TaskPriority, dueOn?: string): void;
  onCompleteTask?(taskId: string, complete: boolean): void;
  onArchiveTask?(taskId: string, archived: boolean): void;
  onTasksChange?(): void;
  showArchivedTasks?: boolean;
  onShowArchivedTasksChange?(show: boolean): void;
}

const dense = true;

/** Long paths/URLs in list rows need this so flex layout does not overflow the dialog. */
const listItemRowSx = { alignItems: 'flex-start' as const, py: 0.5, minWidth: 0 };
const listItemTextSx = { minWidth: 0, pr: 1 };
const longTextSx = { wordBreak: 'break-all' as const, overflowWrap: 'anywhere' as const };

function formatContentTypeLabel(contentTypeId: string): string {
  const parts = contentTypeId.split('/').filter(Boolean);
  if (parts.length === 0) {
    return contentTypeId;
  }
  const namePart = parts[parts.length - 1].replace(/[-_]/g, ' ');
  const label = namePart.charAt(0).toUpperCase() + namePart.slice(1);
  if (parts.length > 1) {
    const category = parts[0].charAt(0).toUpperCase() + parts[0].slice(1);
    return `${label} (${category})`;
  }
  return label;
}

function resolveContentInternalName(item: Record<string, unknown>): string {
  const candidates = [item.internalName, item.label, item['internal-name']];
  for (const candidate of candidates) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  if (typeof item.path === 'string' && item.path) {
    const segments = item.path.split('/').filter(Boolean);
    return segments[segments.length - 1] || item.path;
  }
  return 'Untitled';
}

function groupContentByType(items: Array<Record<string, unknown>>): Array<[string, Array<Record<string, unknown>>]> {
  const groups = new Map<string, Array<Record<string, unknown>>>();
  items.forEach((item) => {
    const type = (item.contentTypeId as string) || (item.contentType as string) || 'Other';
    if (!groups.has(type)) {
      groups.set(type, []);
    }
    groups.get(type)!.push(item);
  });
  return Array.from(groups.entries()).sort(([a], [b]) => a.localeCompare(b));
}

const CardDetails = ({
  card,
  cardDetails,
  onRemoveAttachment,
  onRemoveContentItem,
  onAddComment,
  onResolveComment,
  onArchiveComment,
  showArchivedComments = false,
  onShowArchivedCommentsChange,
  onCreateTask,
  onCompleteTask,
  onArchiveTask,
  onTasksChange,
  showArchivedTasks = false,
  onShowArchivedTasksChange
}: CardDetailsProps) => {
  const { previewItem, previewPath } = useStudioItemPreview();

  const handleRemoveAttachment = (id: string) => {
    onRemoveAttachment(id);
  };

  const handleRemoveContentItem = (path: string) => {
    if (onRemoveContentItem) {
      onRemoveContentItem(path);
    }
  };

  const contentItems = cardDetails.attachedContentItems ?? [];
  const documents = cardDetails.attachedDocuments ?? [];
  const comments = cardDetails.comments ?? [];
  const tasks = cardDetails.tasks ?? [];

  const contentGroups = useMemo(
    () => groupContentByType(contentItems as Array<Record<string, unknown>>),
    [contentItems]
  );

  return (
    <Stack spacing={1.25} sx={{ py: 0, px: 0, minWidth: 0, maxWidth: '100%' }}>
      <Stack spacing={0.35} sx={{ minWidth: 0 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.06, textTransform: 'uppercase' }}>
          Description
        </Typography>
        <Typography
          variant="body2"
          color="text.primary"
          sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.5, ...longTextSx }}
        >
          {card.desc || '—'}
        </Typography>
      </Stack>

      <Divider flexItem sx={{ my: 0.25 }} />

      <Stack spacing={0.75}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.06, textTransform: 'uppercase' }}>
          Related content
        </Typography>
        {contentItems.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 0.5 }}>
            No linked content items.
          </Typography>
        ) : (
          <Stack spacing={1}>
            {contentGroups.map(([contentTypeId, items]) => (
              <Stack key={contentTypeId} spacing={0.35}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, pl: 0.25 }}>
                  {formatContentTypeLabel(contentTypeId)}
                </Typography>
                <List
                  dense={dense}
                  disablePadding
                  sx={{ bgcolor: 'action.hover', borderRadius: 1, minWidth: 0, overflowX: 'hidden' }}
                >
                  {items.map((contentItem, contentIndex) => {
                    const path = (contentItem.path as string) || '';
                    const internalName = resolveContentInternalName(contentItem);
                    return (
                      <ListItem
                        key={path || `${contentTypeId}-${contentIndex}`}
                        secondaryAction={
                          path ? (
                            <IconButton
                              edge="end"
                              aria-label="remove attachment"
                              size="small"
                              onClick={() => handleRemoveContentItem(path)}
                            >
                              <ClearRoundedIcon fontSize="small" />
                            </IconButton>
                          ) : undefined
                        }
                        sx={listItemRowSx}
                      >
                        <ListItemText
                          sx={listItemTextSx}
                          primary={
                            <Tooltip title={path || internalName} placement="top-start" enterDelay={400}>
                              <Typography
                                variant="body2"
                                component="span"
                                onClick={() => previewItem(contentItem as Record<string, unknown> & { path: string })}
                                sx={(theme) => ({
                                  ...longTextSx,
                                  cursor: 'pointer',
                                  color: theme.palette.mode === 'dark' ? theme.palette.primary.light : theme.palette.primary.main,
                                  '&:hover': { textDecoration: 'underline' }
                                })}
                              >
                                {internalName}
                              </Typography>
                            </Tooltip>
                          }
                          primaryTypographyProps={{ variant: 'body2', component: 'div' }}
                        />
                      </ListItem>
                    );
                  })}
                </List>
              </Stack>
            ))}
          </Stack>
        )}
      </Stack>

      <Divider flexItem sx={{ my: 0.25 }} />

      <Stack spacing={0.5}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.06, textTransform: 'uppercase' }}>
          Documents &amp; assets
        </Typography>
        {documents.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 0.5 }}>
            No file attachments.
          </Typography>
        ) : (
          <List
            dense={dense}
            disablePadding
            sx={{ bgcolor: 'action.hover', borderRadius: 1, minWidth: 0, overflowX: 'hidden' }}
          >
            {documents.map((document, docIndex) => {
              const displayPath = document.path || document.url || '';
              const fileName = resolveAttachmentDisplayName(document);
              return (
                <ListItem
                  key={document.id ?? document.url ?? docIndex}
                  secondaryAction={
                    <IconButton
                      edge="end"
                      aria-label="remove attachment"
                      size="small"
                      onClick={() => handleRemoveAttachment(document.id)}
                    >
                      <ClearRoundedIcon fontSize="small" />
                    </IconButton>
                  }
                  sx={listItemRowSx}
                >
                  <ListItemText
                    sx={listItemTextSx}
                  primary={
                    <Tooltip title={displayPath} placement="top-start" enterDelay={400}>
                      <Typography
                        variant="body2"
                        component="span"
                        onClick={() => previewPath(displayPath, fileName)}
                        sx={(theme) => ({
                          ...longTextSx,
                          display: 'block',
                          maxWidth: '100%',
                          minWidth: 0,
                          cursor: 'pointer',
                          color: theme.palette.mode === 'dark' ? theme.palette.primary.light : theme.palette.primary.main,
                          '&:hover': { textDecoration: 'underline' }
                        })}
                      >
                        {fileName}
                      </Typography>
                    </Tooltip>
                  }
                    primaryTypographyProps={{ variant: 'body2', component: 'div' }}
                  />
                </ListItem>
              );
            })}
          </List>
        )}
      </Stack>

      <Divider flexItem sx={{ my: 0.25 }} />

      <Stack spacing={0.75}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.06, textTransform: 'uppercase' }}>
          Comments
        </Typography>
        <CommentsSection
          comments={comments}
          onAddComment={onAddComment}
          onResolveComment={onResolveComment}
          onArchiveComment={onArchiveComment}
          showArchived={showArchivedComments}
          onShowArchivedChange={onShowArchivedCommentsChange}
        />
      </Stack>

      <Divider flexItem sx={{ my: 0.25 }} />

      <Stack spacing={0.75}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.06, textTransform: 'uppercase' }}>
          Tasks
        </Typography>
        <PackageTasksSection
          tasks={tasks}
          onCreateTask={onCreateTask}
          onCompleteTask={onCompleteTask}
          onArchiveTask={onArchiveTask}
          onTasksChange={onTasksChange}
          showArchived={showArchivedTasks}
          onShowArchivedChange={onShowArchivedTasksChange}
        />
      </Stack>
    </Stack>
  );
};

export default CardDetails;
