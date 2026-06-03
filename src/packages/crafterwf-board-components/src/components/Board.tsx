import * as React from 'react';
import { useEffect, useState } from 'react';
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
  Tooltip,
  CircularProgress
} from '@mui/material';

import { DragDropContext, Draggable, Droppable } from 'react-beautiful-dnd';

import useActiveSiteId from '@craftercms/studio-ui/hooks/useActiveSiteId';
import { ApiResponse, ApiResponseErrorState } from '@craftercms/studio-ui';
import BoardCard from './BoardCard';
import CardRecord from '../types/CardRecord';
import {
  loadBoard,
  createPackage,
  movePackage,
  mapBoardResponse,
  BoardApiResponse,
  BoardView
} from '../api/workflowApi';
import { resolveBoardBackgroundColor, resolveStepColor } from '../colors';

export interface BoardProps {
  /** Widget config may still pass boardId; treated as workflowId */
  boardId?: string;
  workflowId?: string;
  /** When set, opens the package card details after the board loads */
  openPackageId?: string;
}

const Board = ({ boardId, workflowId: workflowIdProp, openPackageId: initialOpenPackageId }: BoardProps) => {
  const siteId = useActiveSiteId();
  const workflowId = workflowIdProp || boardId;
  const [error, setError] = useState<ApiResponse>();
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  const [createCardOpen, setCreateCardOpen] = React.useState(false);
  const [newCardTitle, setNewCardTitle] = React.useState('');
  const [newCardDescription, setNewCardDescription] = React.useState('');
  const [newCardColor, setNewCardColor] = React.useState('blue');
  const [newCardList, setNewCardList] = React.useState('');

  const [openPackageId, setOpenPackageId] = React.useState<string | null>(initialOpenPackageId ?? null);
  const pendingOpenPackageId = React.useRef<string | null>(initialOpenPackageId ?? null);

  const [state, setState] = useState<{
    board: BoardView['board'] | null;
    lists: BoardView['lists'] | null;
  }>({
    board: null,
    lists: null
  });

  useEffect(() => {
    if (initialOpenPackageId) {
      pendingOpenPackageId.current = initialOpenPackageId;
      setOpenPackageId(initialOpenPackageId);
    }
  }, [initialOpenPackageId]);

  useEffect(() => {
    if (!pendingOpenPackageId.current || loading || !state.lists?.length) {
      return;
    }
    const packageId = pendingOpenPackageId.current;
    const found = state.lists.some((list) => list.cards.some((card) => card.id === packageId));
    if (found) {
      setOpenPackageId(packageId);
      pendingOpenPackageId.current = null;
    }
  }, [loading, state.lists]);

  const onDragEnd = (result) => {
    const cardId = result.draggableId;
    const targetListIdIndex = result.destination.index;
    const targetListId = result.destination.droppableId;
    const sourceListIndex = result.source.index;
    const sourceListId = result.source.droppableId;

    if (sourceListId === targetListId && sourceListIndex == targetListIdIndex) return;

    moveCard(cardId, sourceListId, targetListId, targetListIdIndex);
  };

  const handleCreateCard = () => {
    const title = newCardTitle.trim() || 'New Package';
    if (!newCardList) {
      setError({ code: '1001', message: 'No workflow step selected' } as ApiResponse);
      return;
    }
    addCardToList(newCardList, title, newCardDescription.trim(), newCardColor);
  };

  const handleAddCardToList = (listId: string) => {
    setNewCardList(listId);
    setNewCardTitle('');
    setNewCardDescription('');
    setCreateCardOpen(true);
  };

  const handleAddCardToListCancel = () => {
    setCreateCardOpen(false);
  };

  const addCardToList = (listId: string, title: string, desc: string, color: string) => {
    if (!siteId) {
      setError({ code: '1001', message: 'Site is not available' } as ApiResponse);
      return;
    }

    setCreating(true);
    createPackage(siteId, listId, title, desc, color).subscribe({
      next: () => {
        setCreating(false);
        setError(undefined);
        setCreateCardOpen(false);
        setNewCardTitle('');
        setNewCardDescription('');
        loadBoardData();
      },
      error(e) {
        console.error(e);
        setCreating(false);
        setError(
          e.response?.response ?? ({ code: '?', message: 'Failed to create package. Check browser console.' } as ApiResponse)
        );
      }
    });
  };

  const moveCard = (cardId: string, sourceListId: string, targetListId: string, targetListIdIndex: number) => {
    let sourceList = state.lists?.find((list) => list.id === sourceListId);
    let targetList = state.lists?.find((list) => list.id === targetListId);
    let card = sourceList?.cards.find((c) => c.id === cardId);

    if (sourceList && targetList && card) {
      sourceList.cards = sourceList.cards.filter((curCard) => curCard.id != cardId);
      targetList.cards.splice(targetListIdIndex, 0, card);
    }

    movePackage(siteId, cardId, targetListId, targetListIdIndex).subscribe({
      next: () => loadBoardData(),
      error(e) {
        console.error(e);
        setError(
          e.response?.response ?? ({ code: '?', message: 'Unknown Error. Check browser console.' } as ApiResponse)
        );
        loadBoardData();
      }
    });
  };

  const loadBoardData = () => {
    if (!siteId) {
      return;
    }

    loadBoard(siteId, workflowId).subscribe({
      next: (response) => {
        const mapped = mapBoardResponse(response.response.result as BoardApiResponse);
        setError(undefined);
        setState({
          board: mapped.board,
          lists: mapped.lists
        });
        setLoading(false);
      },
      error(e) {
        console.error(e);
        setLoading(false);
        setError(
          e.response?.response ?? ({ code: '?', message: 'Unknown Error. Check browser console.' } as ApiResponse)
        );
      }
    });
  };

  useEffect(() => {
    if (!siteId) {
      return;
    }

    setLoading(true);
    loadBoardData();
    const intervalRef = setInterval(loadBoardData, 5000);
    return () => clearInterval(intervalRef);
  }, [siteId, workflowId]);

  const handlePackageBoardChanged = React.useCallback(() => {
    loadBoardData();
  }, [siteId, workflowId]);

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
        margin: 0,
        paddingTop: theme.spacing(2.5),
        paddingLeft: theme.spacing(2.5),
        paddingRight: theme.spacing(2),
        paddingBottom: theme.spacing(2),
        ...(state.board?.prefs?.backgroundImage
          ? {
              backgroundImage: `url(${state.board.prefs.backgroundImage})`,
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              backgroundRepeat: 'no-repeat',
              backgroundAttachment: 'local'
            }
          : state.board
            ? {
                bgcolor: resolveBoardBackgroundColor(state.board.prefs?.backgroundColor)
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
          {loading && !state.lists && !error && (
            <Box
              sx={{
                display: 'flex',
                flex: 1,
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 200
              }}
            >
              <CircularProgress size={32} />
            </Box>
          )}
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
              state.lists.map((list) => (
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
                    pl: 1,
                    borderRadius: 2,
                    border: `1px solid ${theme.palette.divider}`,
                    borderLeft: `4px solid ${resolveStepColor(list.color)}`,
                    bgcolor:
                      theme.palette.mode === 'dark' ? 'rgba(18, 18, 18, 0.94)' : 'rgba(255, 255, 255, 0.92)',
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
                    {(provided) => (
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
                              theme.palette.mode === 'dark' ? theme.palette.grey[700] : theme.palette.grey[400]
                          }
                        })}
                        {...provided.droppableProps}
                        ref={provided.innerRef}
                      >
                        {list.cards &&
                          list.cards.map((card, cardIndex) => (
                            <Draggable key={card.id} draggableId={card.id} index={cardIndex}>
                              {(provided) => (
                                <div ref={provided.innerRef} {...provided.draggableProps} {...provided.dragHandleProps}>
                                  <Box sx={{ py: 0.25 }}>
                                    <BoardCard
                                      card={card}
                                      detailsOpen={openPackageId === card.id}
                                      onDetailsOpen={() => setOpenPackageId(card.id)}
                                      onDetailsClose={() => setOpenPackageId(null)}
                                      onPackageChanged={handlePackageBoardChanged}
                                    />
                                  </Box>
                                  {provided.placeholder}
                                </div>
                              )}
                            </Draggable>
                          ))}
                        <Box sx={{ minHeight: 12, flexShrink: 0 }} aria-hidden />
                      </Box>
                    )}
                  </Droppable>
                  <Button
                    size="small"
                    variant="text"
                    aria-label="add package"
                    onClick={() => handleAddCardToList(list.id)}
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
                    Add package
                  </Button>
                </Paper>
              ))}
          </Box>
        </Box>
      </DragDropContext>
      {state.board && (
        <Tooltip title="Refresh board">
          <Fab
            onClick={loadBoardData}
            aria-label="Refresh board"
            size="medium"
            sx={(theme) => ({
              position: 'fixed',
              bottom: 24,
              right: 24,
              zIndex: theme.zIndex.modal + 2
            })}
            color="primary"
          >
            <RefreshRoundedIcon />
          </Fab>
        </Tooltip>
      )}

      <Dialog open={createCardOpen} onClose={handleAddCardToListCancel} fullWidth maxWidth="sm">
        <DialogTitle>New package</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              value={newCardTitle}
              onChange={(e) => setNewCardTitle(e.target.value)}
              label="Title"
              placeholder="New package"
              variant="outlined"
              fullWidth
              autoFocus
            />
            <TextField
              value={newCardDescription}
              onChange={(e) => setNewCardDescription(e.target.value)}
              label="Description"
              variant="outlined"
              fullWidth
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleAddCardToListCancel} disabled={creating}>
            Cancel
          </Button>
          <Button onClick={handleCreateCard} disabled={creating}>
            {creating ? 'Creating…' : 'Create'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Board;
