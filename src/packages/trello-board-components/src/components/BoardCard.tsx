import * as React from 'react';
import { useEffect, useState, useMemo } from 'react';

import { useDispatch } from 'react-redux';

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
  Badge
} from '@mui/material';
import IconButton, { IconButtonProps } from '@mui/material/IconButton';
import AttachmentRoundedIcon from '@mui/icons-material/AttachmentRounded';

import { get } from '@craftercms/studio-ui/utils/ajax';
import { ApiResponse, ApiResponseErrorState } from '@craftercms/studio-ui';
import { fetchSandboxItem, fetchItemsByPath } from '@craftercms/studio-ui/services/content';
import useActiveSiteId from '@craftercms/studio-ui/hooks/useActiveSiteId';

import CardRecord from '../types/CardRecord';
import CardDetailsRecord from '../types/CardRecord';
import CardDetails from './CardDetails';
import BoardCardActions from './CardActions';

export interface BoardCardProps {
  card: CardRecord;
}

/**
 * Trello `cover.color` is often a named token (e.g. `blue`). MUI `getContrastText` / color
 * utilities only accept #hex, rgb(), hsl(), etc. — named CSS colors throw minified error #9.
 */
const TRELLO_COVER_NAMED_HEX: Record<string, string> = {
  black: '#000000',
  blue: '#0079bf',
  green: '#61bd4f',
  lime: '#51e898',
  orange: '#ff9f1a',
  pink: '#ff78cb',
  purple: '#c377e0',
  red: '#eb5a46',
  sky: '#00c2e0',
  yellow: '#f2d600'
};

/** Color string safe for `theme.palette.getContrastText` (hex / rgb / hsl only). */
function trelloCoverColorToMuiColor(color: string | undefined | null): string | undefined {
  if (color == null || typeof color !== 'string') return undefined;
  const t = color.trim();
  if (!t) return undefined;
  if (t.startsWith('#')) return t;
  if (/^rgba?\(/i.test(t)) return t;
  if (/^hsla?\(/i.test(t)) return t;
  const mapped = TRELLO_COVER_NAMED_HEX[t.toLowerCase()];
  if (mapped) return mapped;
  return undefined;
}

/** Resolved color for borders/backgrounds; falls back to raw only when truthy (CSS accepts named colors). */
function trelloCoverColorForCss(color: string | undefined | null): string | undefined {
  return trelloCoverColorToMuiColor(color) ?? (color?.trim() || undefined);
}

const BoardCard = ({ card }: BoardCardProps) => {
  const PLUGIN_SERVICE_BASE = '/studio/api/2/plugin/script/plugins/org/rd/plugin/trellowf/trellowf';

  const dispatch = useDispatch();
  const [detailsOpen, setDetailsOpen] = React.useState(false);

  const siteId = useActiveSiteId();
  const [error, setError] = useState();
  const [state, setState] = useState();

  const [cardDetailsData, setCardDetailsData] = useState<any>({
    attachedContentItems: null,
    attachedDocuments: null,
    attachments: null
  });

  const loadCardDetailsData = () => {
    // why is this running for each card?
    if (card.badges.attachments === 0) {
      console.log('item has no attachements nothing load');
      return;
    }

    //otherwise get the details
    let serviceUrl = `${PLUGIN_SERVICE_BASE}/card/details.json?siteId=${siteId}&cardId=${card.id}`;

    get(serviceUrl).subscribe({
      next: (response) => {
        // sort our our attachments vs everything else
        let details = response.response.result;

        let newCardDetailsAttachments = { ...cardDetailsData, attachments: details.attachments };
        setCardDetailsData(newCardDetailsAttachments);

        let contentItemPaths = [];
        let documentItems = [];

        details.attachments?.forEach(function (attachment) {
          let url = attachment.url;

          if (url.includes('contentId=')) {
            let path = url.substr(url.indexOf('contentId=') + 10);
            if (path.includes('&')) {
              path = path.substr(0, path.indexOf('&'));
            }

            if (path && path != 'undefined') {
              // why undefined?
              contentItemPaths[contentItemPaths.length] = path;
            }
          } else {
            documentItems[documentItems.length] = attachment;
          }
        });

        // now set the component state
        let newCardDetails = { ...newCardDetailsAttachments, attachedDocuments: documentItems };
        setCardDetailsData(newCardDetails);

        if (contentItemPaths.length > 0) {
          fetchItemsByPath(siteId, contentItemPaths, { castAsDetailedItem: true }).subscribe({
            next(sandboxItems) {
              newCardDetails = { ...newCardDetails, attachedContentItems: sandboxItems };
              setCardDetailsData(newCardDetails);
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
  };

  const handleCardClick = (event: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
    if (event.target === event.currentTarget) {
      setDetailsOpen(true);
      loadCardDetailsData();
    } else {
      event.stopPropagation();
    }
  };

  const handleCardCloseClick = () => {
    setDetailsOpen(false);
  };

  const handleShowMoreClick = () => {
    if (!detailsOpen) {
      setDetailsOpen(true);
      loadCardDetailsData();
    }
  };

  const handleRemoveAttachment = (url) => {
    cardDetailsData.attachments?.forEach(function (attachment) {
      if (attachment.url.includes(url)) {
        let serviceUrl = `${PLUGIN_SERVICE_BASE}/card/remove-attachment.json?siteId=${siteId}&cardId=${card.id}&attachmentId=${attachment.id}`;

        get(serviceUrl).subscribe({
          next: (response) => {
            loadCardDetailsData();
          },
          error(e) {
            console.error(e);
          }
        });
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
          borderTop: card.cover?.color ? `4px solid ${trelloCoverColorForCss(card.cover.color)}` : undefined,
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
          action={<BoardCardActions card={card} cardDetails={cardDetailsData} onMenuOpen={loadCardDetailsData} />}
          title={card.name}
          titleTypographyProps={{ variant: 'body2', fontWeight: 600 }}
          sx={{ py: 1, cursor: 'pointer', '& .MuiCardHeader-action': { alignSelf: 'center', m: 0 } }}
          onClick={(e) => {
            handleCardClick(e);
          }}
        />
        {card.badges.attachments > 0 && (
          <CardActions disableSpacing onClick={handleShowMoreClick}>
            <IconButton size="small" aria-label="cart">
              <Badge badgeContent={card.badges.attachments} color="primary">
                <AttachmentRoundedIcon />
              </Badge>
            </IconButton>
          </CardActions>
        )}
      </Card>

      <Dialog
        open={detailsOpen}
        onClose={handleCardCloseClick}
        fullWidth
        maxWidth="sm"
        scroll="paper"
        aria-labelledby="trello-card-details-title"
        PaperProps={{
          sx: { borderRadius: 2, maxWidth: '100%', overflow: 'hidden' }
        }}
      >
        <DialogTitle
          id="trello-card-details-title"
          sx={(theme) => {
            const cover = trelloCoverColorToMuiColor(card.cover?.color);
            if (cover) {
              return {
                py: 1.5,
                pr: 5,
                backgroundColor: cover,
                color: theme.palette.getContrastText(cover),
                borderBottom: `1px solid ${theme.palette.divider}`
              };
            }
            return {
              py: 1.5,
              pr: 5,
              borderBottom: `1px solid ${theme.palette.divider}`
            };
          }}
        >
          <Typography
            component="span"
            variant="subtitle1"
            fontWeight={600}
            sx={{ color: 'inherit', wordBreak: 'break-word', overflowWrap: 'anywhere' }}
          >
            {card.name}
          </Typography>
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
          <CardDetails card={card} cardDetails={cardDetailsData} onRemoveAttachment={handleRemoveAttachment} />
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
