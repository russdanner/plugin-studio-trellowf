import * as React from 'react';
import { useEffect, useState } from 'react';
import { DragDropContext, Draggable, Droppable, DropResult } from 'react-beautiful-dnd';

import {
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import DragIndicatorRoundedIcon from '@mui/icons-material/DragIndicatorRounded';

import { ApiResponse, ApiResponseErrorState } from '@craftercms/studio-ui';
import useActiveSiteId from '@craftercms/studio-ui/hooks/useActiveSiteId';
import { saveWorkflowDefinition, WorkflowDetail, WorkflowStepDto } from '../../api/adminApi';
import {
  BOARD_BACKGROUND_SWATCHES,
  normalizeBoardBackgroundId,
  normalizeStepColorId,
  resolveStepColor,
  STEP_COLOR_SWATCHES
} from '../../colors';
import ColorSwatchPicker from '../ColorSwatchPicker';
import { STEP_NAME_MAX_LENGTH, WORKFLOW_NAME_MAX_LENGTH } from '../../consts';
import { resolveBoardBackgroundColor } from '../../colors';

type EditorStep = WorkflowStepDto & { clientKey: string };

export interface WorkflowEditorDialogProps {
  open: boolean;
  detail: WorkflowDetail;
  onClose(): void;
  onSaved(): void;
}

function reorderSteps(steps: EditorStep[], from: number, to: number): EditorStep[] {
  const next = steps.slice();
  const [removed] = next.splice(from, 1);
  next.splice(to, 0, removed);
  return next;
}

const WorkflowEditorDialog = ({ open, detail, onClose, onSaved }: WorkflowEditorDialogProps) => {
  const siteId = useActiveSiteId();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [boardBackground, setBoardBackground] = useState(BOARD_BACKGROUND_SWATCHES[0].id);
  const [steps, setSteps] = useState<EditorStep[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<ApiResponse>();

  useEffect(() => {
    if (open && detail) {
      setName(detail.workflow.name || '');
      setDescription(detail.workflow.description || '');
      setBoardBackground(
        normalizeBoardBackgroundId(detail.workflow.backgroundColor || detail.workflow.backgroundUrl)
      );
      setSteps(
        (detail.steps || []).map((step, index) => ({
          ...step,
          clientKey: step.id || `existing-${index}`,
          color: normalizeStepColorId(step.color),
          isTerminal: !!step.isTerminal
        }))
      );
      setError(undefined);
    }
  }, [open, detail]);

  const handleDragEnd = (result: DropResult) => {
    if (!result.destination) {
      return;
    }
    setSteps(reorderSteps(steps, result.source.index, result.destination.index));
  };

  const handleAddStep = () => {
    setSteps([
      ...steps,
      {
        clientKey: `new-${Date.now()}-${Math.random()}`,
        name: 'New Step',
        color: STEP_COLOR_SWATCHES[0].id,
        isTerminal: false
      }
    ]);
  };

  const handleRemoveStep = (index: number) => {
    if (steps.length <= 1) {
      window.alert('A workflow must have at least one step.');
      return;
    }
    setSteps(steps.filter((_, i) => i !== index));
  };

  const updateStep = (index: number, patch: Partial<WorkflowStepDto>) => {
    setSteps(steps.map((step, i) => (i === index ? { ...step, ...patch } : step)));
  };

  const handleSave = () => {
    if (!name.trim()) {
      window.alert('Workflow name is required.');
      return;
    }
    if (steps.some((step) => !step.name?.trim())) {
      window.alert('Every step needs a name.');
      return;
    }
    if (steps.some((step) => (step.name?.trim().length ?? 0) > STEP_NAME_MAX_LENGTH)) {
      window.alert(`Step names must be ${STEP_NAME_MAX_LENGTH} characters or fewer.`);
      return;
    }

    if (!siteId) {
      window.alert('No active site selected.');
      return;
    }

    setSaving(true);
    setError(undefined);
    saveWorkflowDefinition(siteId, detail.workflow.id, {
      workflow: {
        ...detail.workflow,
        name: name.trim(),
        description: description.trim(),
        backgroundColor: boardBackground
      },
      steps: steps.map((step, index) => ({
        id: step.id,
        name: step.name.trim(),
        color: normalizeStepColorId(step.color),
        isTerminal: !!step.isTerminal,
        position: (index + 1) * 1000
      }))
    }).subscribe({
      next: () => {
        setSaving(false);
        onSaved();
      },
      error(e) {
        console.error(e);
        setSaving(false);
        setError(
          e.response?.response ?? ({ code: '?', message: 'Unable to save workflow.' } as ApiResponse)
        );
      }
    });
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      fullWidth
      scroll="paper"
      PaperProps={{
        sx: {
          width: { xs: '100%', sm: 'min(96vw, 1200px)' },
          height: { xs: '100%', sm: 'calc(100vh - 48px)' },
          maxHeight: { xs: '100%', sm: 'calc(100vh - 24px)' },
          m: { xs: 0, sm: 2 },
          display: 'flex',
          flexDirection: 'column'
        }
      }}
    >
      <DialogTitle sx={{ flexShrink: 0 }}>Edit workflow</DialogTitle>
      <DialogContent dividers sx={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {error && <ApiResponseErrorState error={error} />}

        <Stack spacing={2} sx={{ flexShrink: 0 }}>
          <TextField
            label="Workflow name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            fullWidth
            required
            inputProps={{ maxLength: WORKFLOW_NAME_MAX_LENGTH }}
          />
          <TextField
            label="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            fullWidth
            multiline
            minRows={2}
          />
          <Stack direction="row" alignItems="center" spacing={1.5} flexWrap="wrap">
            <Typography variant="body2" color="text.secondary" sx={{ flexShrink: 0 }}>
              Board background
            </Typography>
            <ColorSwatchPicker
              swatches={BOARD_BACKGROUND_SWATCHES}
              value={boardBackground}
              onChange={setBoardBackground}
              resolveColor={resolveBoardBackgroundColor}
              size={24}
            />
          </Stack>
        </Stack>

        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
          <Typography variant="subtitle1" fontWeight={600}>
            Steps
          </Typography>
          <Button size="small" startIcon={<AddRoundedIcon />} onClick={handleAddStep}>
            Add step
          </Button>
        </Box>

        <DragDropContext onDragEnd={handleDragEnd}>
          <Droppable droppableId="workflow-steps">
            {(provided) => (
              <Stack
                spacing={1}
                ref={provided.innerRef}
                {...provided.droppableProps}
                sx={{ flex: 1, minHeight: 0, overflowY: 'auto', pr: 0.5 }}
              >
                {steps.map((step, index) => (
                  <Draggable key={step.clientKey} draggableId={step.clientKey} index={index}>
                    {(dragProvided) => (
                      <Box
                        ref={dragProvided.innerRef}
                        {...dragProvided.draggableProps}
                        sx={(theme) => ({
                          display: 'flex',
                          gap: 1,
                          alignItems: 'center',
                          p: 1.25,
                          pl: 1,
                          borderRadius: 1,
                          border: `1px solid ${theme.palette.divider}`,
                          borderLeft: `4px solid ${resolveStepColor(step.color)}`,
                          bgcolor: 'background.paper'
                        })}
                      >
                        <Box {...dragProvided.dragHandleProps} sx={{ color: 'text.secondary', flexShrink: 0 }}>
                          <DragIndicatorRoundedIcon />
                        </Box>
                        <Box
                          sx={{
                            display: 'flex',
                            flex: 1,
                            minWidth: 0,
                            alignItems: 'center',
                            gap: 1.5,
                            flexWrap: { xs: 'wrap', md: 'nowrap' }
                          }}
                        >
                          <TextField
                            label="Step name"
                            value={step.name}
                            onChange={(e) => updateStep(index, { name: e.target.value })}
                            size="small"
                            inputProps={{ maxLength: STEP_NAME_MAX_LENGTH }}
                            sx={{ width: { xs: '100%', sm: 200, md: 220 }, flexShrink: 0 }}
                          />
                          <ColorSwatchPicker
                            label="Color"
                            swatches={STEP_COLOR_SWATCHES}
                            value={normalizeStepColorId(step.color)}
                            onChange={(color) => updateStep(index, { color })}
                            size={22}
                          />
                          <FormControlLabel
                            sx={{ m: 0, flexShrink: 0 }}
                            control={
                              <Checkbox
                                size="small"
                                checked={!!step.isTerminal}
                                onChange={(e) => updateStep(index, { isTerminal: e.target.checked })}
                              />
                            }
                            label="Terminal"
                          />
                        </Box>
                        <IconButton
                          aria-label="Remove step"
                          onClick={() => handleRemoveStep(index)}
                          sx={{ alignSelf: 'center' }}
                        >
                          <DeleteOutlineRoundedIcon />
                        </IconButton>
                      </Box>
                    )}
                  </Draggable>
                ))}
                {provided.placeholder}
              </Stack>
            )}
          </Droppable>
        </DragDropContext>
      </DialogContent>
      <DialogActions sx={{ flexShrink: 0, px: 2, py: 1.5 }}>
        <Button onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button variant="contained" onClick={handleSave} disabled={saving}>
          {saving ? 'Saving…' : 'Save workflow'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default WorkflowEditorDialog;
