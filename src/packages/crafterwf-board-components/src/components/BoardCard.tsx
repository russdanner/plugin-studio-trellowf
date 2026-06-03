import * as React from 'react';
import { useEffect, useRef, useState } from 'react';

import {
  Card,
  CardHeader,
  CardActions,
  Typography,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Badge,
  Box
} from '@mui/material';
import IconButton from '@mui/material/IconButton';
import AttachmentRoundedIcon from '@mui/icons-material/AttachmentRounded';

import { ApiResponse } from '@craftercms/studio-ui';
import { fetchItemsByPath } from '@craftercms/studio-ui/services/content';
import useActiveSiteId from '@craftercms/studio-ui/hooks/useActiveSiteId';

import CardRecord from '../types/CardRecord';
import CardDetailsRecord from '../types/CardDetailsRecord';
import CardDetails from './CardDetails';
import BoardCardActions from './CardActions';
import {
  archiveComment,
  createPackageComment,
  listPackageComments,
  loadPackageDetails,
  removeAttachment,
  resolveComment
} from '../api/workflowApi';
import {
  archiveTask,
  completeTask,
  createPackageTask,
  formatDueOnForApi,
  listPackageTasks,
  notifyTasksUpdated,
  TaskPriority
} from '../api/taskApi';
import { resolveStepColor } from '../colors';
import {
  extractContentPathFromAttachmentUrl,
  isStaticAssetPath,
  isValidContentPath,
  resolveAttachmentDisplayName,
  resolveAttachmentUrl
} from '../utils/attachmentUtils';

export interface BoardCardProps {
  card: CardRecord;
  detailsOpen?: boolean;
  onDetailsOpen?: () => void;
  onDetailsClose?: () => void;
  onPackageChanged?: () => void;
}

function coverColorToMuiColor(color: string | undefined | null): string | undefined {
  if (color == null || typeof color !== 'string') return undefined;
  const resolved = resolveStepColor(color);
  return resolved || undefined;
}

function coverColorForCss(color: string | undefined | null): string | undefined {
  return coverColorToMuiColor(color) ?? (color?.trim() || undefined);
}

const emptyDetails: CardDetailsRecord = {
  attachedContentItems: null,
  attachedDocuments: null,
  attachments: null,
  comments: null,
  tasks: null
};

const BoardCard = ({
  card,
  detailsOpen = false,
  onDetailsOpen,
  onDetailsClose,
  onPackageChanged
}: BoardCardProps) => {
  const siteId = useActiveSiteId();
  const [error, setError] = useState<ApiResponse>();
  const [cardDetailsData, setCardDetailsData] = useState<CardDetailsRecord>(emptyDetails);
  const [showArchivedComments, setShowArchivedComments] = useState(false);
  const [showArchivedTasks, setShowArchivedTasks] = useState(false);
  const ignoreBackdropCloseRef = useRef(false);
  const boardRefreshTimerRef = useRef<number>();

  const serverAddress =
    typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:${window.location.port}`
      : '';

  const loadCommentsOnly = (includeArchived = showArchivedComments) => {
    listPackageComments(siteId, card.id, true, includeArchived).subscribe({
      next: (response) => {
        const comments = response.response?.result?.comments ?? [];
        setCardDetailsData((prev) => ({ ...prev, comments }));
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const loadTasksOnly = (includeArchived = showArchivedTasks) => {
    listPackageTasks(siteId, card.id, true, includeArchived).subscribe({
      next: (response) => {
        const tasks = response.response?.result?.tasks ?? [];
        setCardDetailsData((prev) => ({ ...prev, tasks }));
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const loadCardDetailsData = () => {
    loadPackageDetails(siteId, card.id, serverAddress).subscribe({
      next: (response) => {
        const details = response.response.result;

        const contentItemPaths: string[] = [];
        const documentItems: Array<{ id: string; name: string; url: string; path: string }> = [];

        details.attachments?.forEach((attachment) => {
          const contentPath =
            extractContentPathFromAttachmentUrl(attachment.url || '') ||
            (isStaticAssetPath(attachment.url) ? attachment.url : null);
          const assetUrl = resolveAttachmentUrl(attachment);

          if (contentPath && isStaticAssetPath(contentPath)) {
            documentItems.push({
              id: attachment.id,
              name: resolveAttachmentDisplayName(attachment),
              url: assetUrl,
              path: contentPath
            });
          } else if (contentPath && isValidContentPath(contentPath) && attachment.url?.includes('contentId')) {
            contentItemPaths.push(contentPath);
          } else if (contentPath && isValidContentPath(contentPath)) {
            documentItems.push({
              id: attachment.id,
              name: resolveAttachmentDisplayName(attachment),
              url: assetUrl,
              path: contentPath
            });
          } else if (attachment.url && !attachment.url.includes('contentId=undefined')) {
            documentItems.push({
              id: attachment.id,
              name: resolveAttachmentDisplayName(attachment),
              url: assetUrl,
              path: contentPath || attachment.url
            });
          }
        });

        setCardDetailsData((prev) => ({
          ...prev,
          attachments: details.attachments,
          attachedDocuments: documentItems,
          attachedContentItems: contentItemPaths.length === 0 ? [] : null
        }));

        if (contentItemPaths.length > 0) {
          fetchItemsByPath(siteId, contentItemPaths, { castAsDetailedItem: true }).subscribe({
            next(sandboxItems) {
              setCardDetailsData((prev) => ({ ...prev, attachedContentItems: sandboxItems }));
            }
          });
        }
      },
      error(e) {
        console.error(e);
        setError(
          e.response?.response ?? ({ code: '?', message: 'Unknown Error. Check browser console.' } as ApiResponse)
        );
      }
    });

    loadCommentsOnly();
    loadTasksOnly();
  };

  const scheduleBoardRefresh = () => {
    if (boardRefreshTimerRef.current) {
      window.clearTimeout(boardRefreshTimerRef.current);
    }
    boardRefreshTimerRef.current = window.setTimeout(() => {
      onPackageChanged?.();
    }, 400);
  };

  const handleDetailsChanged = () => {
    loadCardDetailsData();
    scheduleBoardRefresh();
  };

  const handlePackageChanged = () => {
    loadCardDetailsData();
    onPackageChanged?.();
    if (detailsOpen) {
      onDetailsClose?.();
    }
  };

  const openDetails = () => {
    onDetailsOpen?.();
    loadCardDetailsData();
  };

  const handleCardCloseClick = () => {
    onDetailsClose?.();
  };

  const handleDialogClose = (_event: object, reason: 'backdropClick' | 'escapeKeyDown') => {
    if (reason === 'backdropClick' && ignoreBackdropCloseRef.current) {
      return;
    }
    handleCardCloseClick();
  };

  const handleNestedDialogChange = (open: boolean) => {
    ignoreBackdropCloseRef.current = open;
    if (!open) {
      window.setTimeout(() => {
        ignoreBackdropCloseRef.current = false;
      }, 300);
    }
  };

  useEffect(() => {
    if (detailsOpen) {
      loadCardDetailsData();
    }
  }, [detailsOpen, card.id]);

  useEffect(() => {
    return () => {
      if (boardRefreshTimerRef.current) {
        window.clearTimeout(boardRefreshTimerRef.current);
      }
    };
  }, []);

  const handleShowMoreClick = () => {
    if (!detailsOpen) {
      openDetails();
    }
  };

  const handleRemoveAttachment = (attachmentId: string) => {
    const attachment = cardDetailsData.attachments?.find((item) => item.id === attachmentId);
    if (!attachment) {
      return;
    }

    const attachmentType = attachment._type === 'link' ? 'link' : 'content';
    removeAttachment(siteId, card.id, attachment.id, attachmentType).subscribe({
      next: () => handleDetailsChanged(),
      error(e) {
        console.error(e);
      }
    });
  };

  const handleRemoveContentItem = (contentPath: string) => {
    const attachment = cardDetailsData.attachments?.find((item) => {
      const path = extractContentPathFromAttachmentUrl(item.url || '');
      return path === contentPath;
    });

    if (!attachment) {
      return;
    }

    removeAttachment(siteId, card.id, attachment.id, 'content').subscribe({
      next: () => handleDetailsChanged(),
      error(e) {
        console.error(e);
      }
    });
  };

  const handleAddComment = (body: string, mentionedUserIds?: number[]) => {
    createPackageComment(siteId, card.id, body, mentionedUserIds).subscribe({
      next: () => {
        loadCommentsOnly();
        scheduleBoardRefresh();
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const handleResolveComment = (commentId: string, resolved: boolean) => {
    resolveComment(siteId, commentId, resolved).subscribe({
      next: () => {
        loadCommentsOnly();
        scheduleBoardRefresh();
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const handleArchiveComment = (commentId: string, archived: boolean) => {
    archiveComment(siteId, commentId, archived).subscribe({
      next: () => {
        loadCommentsOnly();
        scheduleBoardRefresh();
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const handleShowArchivedCommentsChange = (show: boolean) => {
    setShowArchivedComments(show);
    listPackageComments(siteId, card.id, true, show).subscribe({
      next: (response) => {
        const comments = response.response?.result?.comments ?? [];
        setCardDetailsData((prev) => ({ ...prev, comments }));
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const handleCreateTask = (title: string, priority: TaskPriority, dueOn?: string) => {
    createPackageTask(siteId, card.id, title, priority, formatDueOnForApi(dueOn) || undefined).subscribe({
      next: () => {
        loadTasksOnly();
        notifyTasksUpdated();
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const handleCompleteTask = (taskId: string, complete: boolean) => {
    completeTask(siteId, taskId, complete).subscribe({
      next: () => {
        loadTasksOnly();
        notifyTasksUpdated();
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const handleArchiveTask = (taskId: string, archived: boolean) => {
    archiveTask(siteId, taskId, archived).subscribe({
      next: () => {
        loadTasksOnly();
        notifyTasksUpdated();
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const handleShowArchivedTasksChange = (show: boolean) => {
    setShowArchivedTasks(show);
    listPackageTasks(siteId, card.id, true, show).subscribe({
      next: (response) => {
        const tasks = response.response?.result?.tasks ?? [];
        setCardDetailsData((prev) => ({ ...prev, tasks }));
      },
      error(e) {
        console.error(e);
      }
    });
  };

  return (
    <>
      <Card
        elevation={0}
        sx={(theme) => ({
          borderRadius: 2,
          border: `1px solid ${theme.palette.divider}`,
          borderTop: card.cover?.color ? `4px solid ${coverColorForCss(card.cover.color)}` : undefined,
          boxShadow: theme.shadows[1],
          transition: theme.transitions.create(['box-shadow', 'border-color'], {
            duration: theme.transitions.duration.short
          }),
          '&:hover': {
            boxShadow: theme.shadows[3],
            borderColor: 'action.hover'
          }
        })}
      >
        <CardHeader
          action={
            <BoardCardActions
              card={card}
              cardDetails={cardDetailsData}
              onMenuOpen={loadCardDetailsData}
              onDetailsChanged={handleDetailsChanged}
              onPackageChanged={handlePackageChanged}
              onNestedDialogChange={handleNestedDialogChange}
            />
          }
          title={card.name}
          titleTypographyProps={{ variant: 'body2', fontWeight: 600 }}
          sx={{ py: 1, cursor: 'pointer', '& .MuiCardHeader-action': { alignSelf: 'center', m: 0 } }}
          onClick={() => openDetails()}
        />
        {card.badges.attachments > 0 && (
          <CardActions disableSpacing onClick={handleShowMoreClick}>
            <IconButton size="small" aria-label="attachments">
              <Badge badgeContent={card.badges.attachments} color="primary">
                <AttachmentRoundedIcon />
              </Badge>
            </IconButton>
          </CardActions>
        )}
      </Card>

      <Dialog
        open={detailsOpen}
        onClose={handleDialogClose}
        disableRestoreFocus
        fullWidth
        maxWidth="sm"
        scroll="paper"
        aria-labelledby="workflow-package-details-title"
        PaperProps={{
          sx: { borderRadius: 2, maxWidth: '100%', overflow: 'hidden' }
        }}
      >
        <DialogTitle
          id="workflow-package-details-title"
          sx={(theme) => {
            const cover = coverColorToMuiColor(card.cover?.color);
            if (cover) {
              return {
                py: 1.5,
                pr: 2,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 1,
                backgroundColor: cover,
                color: theme.palette.getContrastText(cover),
                borderBottom: `1px solid ${theme.palette.divider}`
              };
            }
            return {
              py: 1.5,
              pr: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 1,
              borderBottom: `1px solid ${theme.palette.divider}`
            };
          }}
        >
          <Typography
            component="span"
            variant="subtitle1"
            fontWeight={600}
            sx={{ color: 'inherit', wordBreak: 'break-word', overflowWrap: 'anywhere', flex: 1, minWidth: 0 }}
          >
            {card.name}
          </Typography>
          <Box sx={{ flexShrink: 0 }}>
            <BoardCardActions
              card={card}
              cardDetails={cardDetailsData}
              onMenuOpen={loadCardDetailsData}
              onDetailsChanged={handleDetailsChanged}
              onPackageChanged={handlePackageChanged}
              onNestedDialogChange={handleNestedDialogChange}
              variant="button"
            />
          </Box>
        </DialogTitle>
        <DialogContent
          dividers
          sx={{
            overflowY: 'auto',
            overflowX: 'hidden',
            maxHeight: { xs: 'min(72vh, 560px)', sm: 'min(65vh, 520px)' },
            scrollbarWidth: 'thin',
            px: 2,
            py: 1.5,
            minWidth: 0
          }}
        >
          <CardDetails
            card={card}
            cardDetails={cardDetailsData}
            onRemoveAttachment={handleRemoveAttachment}
            onRemoveContentItem={handleRemoveContentItem}
            onAddComment={handleAddComment}
            onResolveComment={handleResolveComment}
            onArchiveComment={handleArchiveComment}
            showArchivedComments={showArchivedComments}
            onShowArchivedCommentsChange={handleShowArchivedCommentsChange}
            onCreateTask={handleCreateTask}
            onCompleteTask={handleCompleteTask}
            onArchiveTask={handleArchiveTask}
            onTasksChange={() => loadTasksOnly()}
            showArchivedTasks={showArchivedTasks}
            onShowArchivedTasksChange={handleShowArchivedTasksChange}
          />
        </DialogContent>
        <DialogActions sx={{ px: 2, py: 1.5, justifyContent: 'flex-end' }}>
          <Button onClick={handleCardCloseClick} variant="contained" color="primary" size="medium">
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default BoardCard;
