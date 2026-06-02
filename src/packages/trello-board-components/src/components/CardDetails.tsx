import * as React from 'react';

import { Typography, Link, Stack, Divider, Box } from '@mui/material';

import ClearRoundedIcon from '@mui/icons-material/ClearRounded';

import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemText from '@mui/material/ListItemText';

import ItemDisplay from '@craftercms/studio-ui/components/ItemDisplay';

import CardRecord from '../types/CardRecord';
import CardDetailsRecord from '../types/CardDetailsRecord';

export interface CardDetailsProps {
  card: CardRecord;
  cardDetails: CardDetailsRecord;
  onRemoveAttachment(id): void;
}

const dense = true;
const showAttachmentPath = true;

/** Long paths/URLs in list rows need this so flex layout does not overflow the dialog. */
const listItemRowSx = { alignItems: 'flex-start' as const, py: 0.5, minWidth: 0 };
const listItemTextSx = { minWidth: 0, pr: 1 };
const longTextSx = { wordBreak: 'break-all' as const, overflowWrap: 'anywhere' as const };

const CardDetails = ({ card, cardDetails, onRemoveAttachment }: CardDetailsProps) => {
  const handleRemoveAttachment = (id) => {
    onRemoveAttachment(id);
  };

  const contentItems = cardDetails.attachedContentItems ?? [];
  const documents = cardDetails.attachedDocuments ?? [];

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

      <Stack spacing={0.5}>
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, letterSpacing: 0.06, textTransform: 'uppercase' }}>
          Related content
        </Typography>
        {contentItems.length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ py: 0.5 }}>
            No linked content items.
          </Typography>
        ) : (
          <List
            dense={dense}
            disablePadding
            sx={{ bgcolor: 'action.hover', borderRadius: 1, minWidth: 0, overflowX: 'hidden' }}
          >
            {contentItems.map((contentItem, contentIndex) => (
              <ListItem
                key={contentItem.path ?? contentIndex}
                secondaryAction={
                  <IconButton
                    edge="end"
                    aria-label="remove attachment"
                    size="small"
                    onClick={() => {
                      handleRemoveAttachment(contentItem.path);
                    }}
                  >
                    <ClearRoundedIcon fontSize="small" />
                  </IconButton>
                }
                sx={listItemRowSx}
              >
                <ListItemText
                  sx={listItemTextSx}
                  primary={
                    <Box sx={{ minWidth: 0, maxWidth: '100%', ...longTextSx }}>
                      <ItemDisplay key={contentItem.path} item={contentItem} showNavigableAsLinks={false} />
                    </Box>
                  }
                  secondary={showAttachmentPath ? contentItem.path : null}
                  primaryTypographyProps={{ variant: 'body2' }}
                  secondaryTypographyProps={{ variant: 'caption', sx: longTextSx }}
                />
              </ListItem>
            ))}
          </List>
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
            {documents.map((document, docIndex) => (
              <ListItem
                key={document.id ?? document.url ?? docIndex}
                secondaryAction={
                  <IconButton
                    edge="end"
                    aria-label="remove attachment"
                    size="small"
                    onClick={() => handleRemoveAttachment(document.url)}
                  >
                    <ClearRoundedIcon fontSize="small" />
                  </IconButton>
                }
                sx={listItemRowSx}
              >
                <ListItemText
                  sx={listItemTextSx}
                  primary={
                    <Link
                      href={document.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      variant="body2"
                      sx={{
                        ...longTextSx,
                        display: 'block',
                        maxWidth: '100%',
                        minWidth: 0
                      }}
                    >
                      {document.name}
                    </Link>
                  }
                  primaryTypographyProps={{ variant: 'body2', component: 'div' }}
                />
              </ListItem>
            ))}
          </List>
        )}
      </Stack>
    </Stack>
  );
};

export default CardDetails;
