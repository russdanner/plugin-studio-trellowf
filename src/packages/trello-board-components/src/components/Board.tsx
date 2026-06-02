import * as React from 'react';
import { useEffect, useState } from 'react';
import LaunchRoundedIcon from '@mui/icons-material/LaunchRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';

import {
  Box,
  Paper,
  Typography,
  cardClasses,
  Fab,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Stack,
  Tooltip
} from '@mui/material';

import { DragDropContext, Draggable, Droppable } from 'react-beautiful-dnd';

import { createCustomDocumentEventListener } from '@craftercms/studio-ui/utils/dom';
import useActiveSiteId from '@craftercms/studio-ui/hooks/useActiveSiteId';
import { get } from '@craftercms/studio-ui/utils/ajax';
import { ApiResponse, ApiResponseErrorState } from '@craftercms/studio-ui';
import BoardCard from './BoardCard';
import CardRecord from '../types/CardRecord';

export interface BoardProps {
  boardId: string;
}

const Board = ({ boardId }: BoardProps) => {
  const siteId = useActiveSiteId();
  const [error, setError] = useState();

  const [createCardOpen, setCreateCardOpen] = React.useState(false);

  const [newCardTitle, setNewCardTitle] = React.useState('New Card');
  const [newCardDescription, setNewCardDescription] = React.useState('');
  const [newCardColor, setNewCardColor] = React.useState('red');
  const [newCardList, setNewCardList] = React.useState('');

  const handleTitleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setNewCardTitle(event.target.value as string);
  };

  const handleDescriptionChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setNewCardDescription(event.target.value as string);
  };

  let hooked = false;
  const setHooked = (b) => {
    hooked = b;
  };

  //const [hooked, setHooked] = React.useState(false);
  const [hookedSuccess, setHookedSuccess] = React.useState(true);

  const [state, setState] = useState({
    board: null,
    lists: null as Array<{
      id: string;
      name: string;
      cards: Array<CardRecord>;
    }>
  });

  const PLUGIN_SERVICE_BASE = '/studio/api/2/plugin/script/plugins/org/rd/plugin/trellowf/trellowf';

  createCustomDocumentEventListener('TRELLO_CARD_UPDATE', (response) => {
    alert('stuff happened');
    loadBoardData();
  });

  const onDragEnd = (result) => {
    const cardId = result.draggableId;
    const targetListIdIndex = result.destination.index;
    const targetListId = result.destination.droppableId;
    const sourceListIndex = result.source.index;
    const sourceListId = result.source.droppableId;

    // guard on no move
    if (sourceListId === targetListId && sourceListIndex == targetListIdIndex) return;

    moveCard(cardId, sourceListId, targetListId, targetListIdIndex);
  };

  const handleCreateCard = () => {
    addCardToList(newCardList, newCardTitle, newCardDescription, newCardColor);
    setCreateCardOpen(false);
  };

  const handleAddCardToList = (listId) => {
    setNewCardList(listId);
    setCreateCardOpen(true);
  };

  const handleAddCardToListCancel = () => {
    setCreateCardOpen(false);
  };

  const addCardToList = (listId, title, desc, color) => {
    let serviceUrl = `${PLUGIN_SERVICE_BASE}/card/create.json?siteId=${siteId}&listId=${listId}&title=${title}&description=${desc}&color=${color}`;
    get(serviceUrl).subscribe({
      next: (response) => {
        loadBoardData();
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const moveCard = (cardId, sourceListId, targetListId, targetListIdIndex) => {
    // update the board data locally
    let sourceList = state.lists.find((list) => {
      return list.id === sourceListId;
    });
    let targetList = state.lists.find((list) => {
      return list.id === targetListId;
    });
    // @ts-ignore
    let card = sourceList.cards.find((card) => {
      return card.id === cardId;
    });

    // @ts-ignore
    sourceList.cards = sourceList.cards.filter((curCard) => curCard.id != cardId);
    // @ts-ignore
    targetList.cards.splice(targetListIdIndex, 0, card);

    // Update the card on the server
    let serviceUrl = `${PLUGIN_SERVICE_BASE}/card/move.json?siteId=${siteId}&listId=${targetListId}&cardId=${cardId}&index=${targetListIdIndex}`;

    get(serviceUrl).subscribe({
      next: (response) => {
        loadBoardData();
      },
      error(e) {
        console.error(e);
        setError(
          e.response?.response ?? ({ code: '?', message: 'Unknown Error. Check browser console.' } as ApiResponse)
        );
      }
    });
  };

  const hookBoardNotifications = (boardId) => {
    if (hooked === false && hookedSuccess === true) {
      console.log('hooking board notificaitons hooked: [' + hooked + '] hookedSuccess [' + hookedSuccess + ']');

      if (window.location.hostname.includes('localhost')) {
        console.log('Board events cannot be recieved on localhost');
        setHooked(true); // Do not try and hook the board
        setHookedSuccess(false); // show notice and refresh button
      } else {
        const serverAddress = window.location.protocol + '//' + window.location.hostname + ':' + window.location.port;

        let serviceUrl = `${PLUGIN_SERVICE_BASE}/admin/sethook.json?siteId=${siteId}&boardId=${boardId}&server=${serverAddress}`;

        get(serviceUrl).subscribe({
          next: (response) => {
            console.log('Set hook for board complete');
            setHooked(true);
            setHookedSuccess(true);
          },
          error(e) {
            setHooked(true);
            setHookedSuccess(false); // show notice and refresh button
            console.log('Set hook for board failed');
            console.error(e);
          }
        });
      }
    }
  };

  const refreshBoard = () => {
    clearBoardDataCache();
  };

  const clearBoardDataCache = () => {
    let serviceUrl = `${PLUGIN_SERVICE_BASE}/cache/clear.json?siteId=${siteId}`;

    get(serviceUrl).subscribe({
      next: (response) => {},
      error(e) {
        console.error(e);
      }
    });
  };

  const loadBoardData = () => {
    let serviceUrl = `${PLUGIN_SERVICE_BASE}/board/lists.json?siteId=${siteId}`;
    if (boardId) {
      serviceUrl += '&boardId=' + boardId;
    }

    get(serviceUrl).subscribe({
      next: (response) => {
        setState({
          ...state,
          board: response.response.result.board,
          lists: response.response.result.lists
        });

        hookBoardNotifications(response.response.result.board.id);
      },
      error(e) {
        console.error(e);
        setError(
          e.response?.response ?? ({ code: '?', message: 'Unknown Error. Check browser console.' } as ApiResponse)
        );
      }
    });
  };

  useEffect(() => {
    loadBoardData();

    let intervalRef = setInterval(() => {
      // poll often. there is a cache on the server
      // polling often lets us pick up hooked updates quickly
      loadBoardData();
    }, 5000);
    return function () {
      clearInterval(intervalRef);
    };
  }, []);

  return (
    <Box
      sx={(theme) => ({
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        flex: 1,
        alignSelf: 'stretch',
        width: '100%',
        minWidth: 0,
        minHeight: '100%',
        height: '100%',
        boxSizing: 'border-box',
        // Keep inside the dialog — no negative margin (avoids harsh right/bottom edge against chrome)
        margin: 0,
        paddingTop: theme.spacing(2.5),
        paddingLeft: theme.spacing(2.5),
        paddingRight: theme.spacing(2),
        paddingBottom: theme.spacing(2),
        ...(state.board?.prefs?.backgroundImage
          ? {
              // Photo only — columns provide their own readable surfaces
              backgroundImage: `url(${state.board.prefs.backgroundImage})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              backgroundAttachment: 'local'
            }
          : {
              bgcolor: 'background.default'
            })
      })}
    >
      <DragDropContext onDragEnd={(result) => onDragEnd(result)}>
        <Box
          sx={{
            position: 'relative',
            display: 'flex',
            flexDirection: 'column',
            flex: 1,
            minHeight: 0,
            width: '100%',
            overflow: 'hidden'
          }}
        >
          {error && <ApiResponseErrorState error={error} />}
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'row',
              flexWrap: 'nowrap',
              alignItems: 'stretch',
              gap: 1.5,
              minWidth: 0,
              flex: 1,
              minHeight: 0,
              overflowX: 'auto',
              overflowY: 'hidden',
              scrollbarWidth: 'thin',
              WebkitOverflowScrolling: 'touch',
              '&::-webkit-scrollbar': { height: 6 },
              '&::-webkit-scrollbar-thumb': {
                borderRadius: 6,
                backgroundColor: 'action.selected'
              }
            }}
          >
            {state.lists &&
              state.lists.map((list) => {
                return (
                  <Paper
                    key={list.id}
                    elevation={0}
                    sx={(theme) => ({
                      flex: '1 1 200px',
                      minWidth: 176,
                      maxWidth: 300,
                      maxHeight: 'min(70vh, 640px)',
                      minHeight: 0,
                      display: 'flex',
                      flexDirection: 'column',
                      p: 1.25,
                      pt: 1,
                      borderRadius: 2,
                      border: `1px solid ${theme.palette.divider}`,
                      bgcolor:
                        theme.palette.mode === 'dark' ? 'rgba(18, 18, 18, 0.94)' : 'rgba(245, 245, 245, 0.96)',
                      boxShadow: theme.shadows[1]
                    })}
                  >
                    <Typography
                      variant="subtitle2"
                      component="h2"
                      sx={{ mb: 0.75, fontWeight: 600, letterSpacing: 0.02, flexShrink: 0 }}
                    >
                      {list.name}
                    </Typography>

                    <Droppable droppableId={list.id}>
                      {(provided, snapshot) => {
                        return (
                          <Box
                            sx={(theme) => ({
                              flex: 1,
                              minHeight: 0,
                              display: 'flex',
                              flexDirection: 'column',
                              [`.${cardClasses.root}:not(:last-child)`]: { mb: 1 },
                              overflowY: 'auto',
                              overflowX: 'hidden',
                              pr: 0.5,
                              scrollbarWidth: 'thin',
                              '&::-webkit-scrollbar': { width: 6 },
                              '&::-webkit-scrollbar-thumb': {
                                borderRadius: 8,
                                backgroundColor:
                                  theme.palette.mode === 'dark'
                                    ? theme.palette.grey[700]
                                    : theme.palette.grey[400]
                              }
                            })}
                            {...provided.droppableProps}
                            ref={provided.innerRef}
                          >
                            {list.cards &&
                              Object.values(list.cards).map((card, cardIndex) => {
                                return (
                                  <Draggable key={card.id} draggableId={card.id} index={cardIndex}>
                                    {(provided, snapshot) => {
                                      return (
                                        <div
                                          ref={provided.innerRef}
                                          {...provided.draggableProps}
                                          {...provided.dragHandleProps}
                                        >
                                          <Box sx={{ py: 0.25 }}>
                                            <BoardCard card={card} />
                                          </Box>
                                          {provided.placeholder}
                                        </div>
                                      );
                                    }}
                                  </Draggable>
                                );
                              })}
                            <Box sx={{ minHeight: snapshot.isDraggingOver ? 48 : 12, flexShrink: 0 }} aria-hidden />
                          </Box>
                        );
                      }}
                    </Droppable>
                    <Button
                      size="small"
                      variant="text"
                      aria-label="add card"
                      onClick={() => {
                        handleAddCardToList(list.id);
                      }}
                      sx={(theme) => ({
                        flexShrink: 0,
                        alignSelf: 'stretch',
                        mt: 'auto',
                        py: 0.75,
                        borderTop: `1px solid ${theme.palette.divider}`,
                        borderRadius: 0,
                        justifyContent: 'flex-start',
                        fontWeight: 600
                      })}
                    >
                      Add card
                    </Button>
                  </Paper>
                );
              })}
          </Box>
        </Box>
      </DragDropContext>
      {state.board && (
        <>
          <Tooltip title="Open in Trello">
            <Fab
              component="a"
              href={state.board.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open board in Trello"
              size="medium"
              sx={(theme) => ({
                position: 'fixed',
                bottom: 24,
                right: 24,
                zIndex: theme.zIndex.modal + 2
              })}
              color="primary"
            >
              <LaunchRoundedIcon />
            </Fab>
          </Tooltip>
          <Tooltip title="Refresh from server">
            <Fab
              onClick={refreshBoard}
              aria-label="Refresh board"
              size="medium"
              sx={(theme) => ({
                position: 'fixed',
                bottom: 96,
                right: 24,
                zIndex: theme.zIndex.modal + 2
              })}
              color="secondary"
            >
              <RefreshRoundedIcon />
            </Fab>
          </Tooltip>
        </>
      )}

      <Dialog
        open={createCardOpen}
        onClose={handleAddCardToListCancel}
        fullWidth
        maxWidth="sm"
        aria-describedby="trello-create-card-description"
      >
        <DialogTitle>New card</DialogTitle>
        <DialogContent>
          <Typography id="trello-create-card-description" variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Add a card to the selected list.
          </Typography>
          <Stack spacing={2}>
            <TextField
              defaultValue="New Card"
              onChange={handleTitleChange}
              id="create-card-title"
              label="Title"
              variant="outlined"
              fullWidth
            />
            <TextField
              defaultValue="A description"
              onChange={handleDescriptionChange}
              id="create-card-description"
              label="Description"
              variant="outlined"
              fullWidth
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleAddCardToListCancel}>Cancel</Button>
          <Button onClick={handleCreateCard}>Create</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Board;
