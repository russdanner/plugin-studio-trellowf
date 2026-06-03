import * as React from 'react';
import { useEffect, useState } from 'react';
import {
  Box,
  Button,
  List,
  ListItem,
  Typography,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
  Paper,
  Container,
  Stack
} from '@mui/material';

import IconButton from '@mui/material/IconButton';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';

import ListItemAvatar from '@mui/material/ListItemAvatar';
import ListItemText from '@mui/material/ListItemText';
import Avatar from '@mui/material/Avatar';
import PhishingRoundedIcon from '@mui/icons-material/PhishingRounded';

import useActiveSiteId from '@craftercms/studio-ui/hooks/useActiveSiteId';
import { get } from '@craftercms/studio-ui/utils/ajax';

export interface HookConsoleProps {}

const HookConsole = ({}: HookConsoleProps) => {
  const PLUGIN_SERVICE_BASE = '/studio/api/2/plugin/script/plugins/org/rd/plugin/crafterwf/crafterwf';

  const siteId = useActiveSiteId();

  const [addHookOpen, setAddHookOpen] = React.useState(false);

  const [hooks, setHooks] = useState({
    items: null as Array<{
      id: string;
      description: string;
      callbackURL: string;
      active: Boolean;
    }>
  });

  const loadHooksData = () => {
    let serviceUrl = `${PLUGIN_SERVICE_BASE}/admin/list-hooks.json?siteId=${siteId}`;

    get(serviceUrl).subscribe({
      next: (response) => {
        setHooks({
          ...hooks,
          items: response.response.result
        });
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const deleteHook = (id) => {
    let serviceUrl = `${PLUGIN_SERVICE_BASE}/admin/delete-hook.json?siteId=${siteId}&id=${id}`;

    get(serviceUrl).subscribe({
      next: (response) => {
        loadHooksData();
      },
      error(e) {
        console.error(e);
      }
    });
  };

  const handleDeleteHook = (id) => {
    deleteHook(id);
  };

  const handleCloseDialog = () => {
    setAddHookOpen(false);
  };

  const handleSubmitAddHook = () => {
    alert('This operation is not supported at this time. Hooks are automatically added for each board.');
    setAddHookOpen(false);
  };

  useEffect(() => {
    loadHooksData();
  }, []);

  return (
    <>
      <Container maxWidth="md" sx={{ py: 3, px: 2 }}>
        <Stack spacing={3} alignItems="center" textAlign="center">
          <Box
            component="img"
            sx={{ width: 'min(280px, 100%)', maxHeight: 160, objectFit: 'contain' }}
            src="/studio/static-assets/images/content_creation.svg"
            alt=""
          />
          <Stack spacing={0.5}>
            <Typography variant="h5" component="h1" fontWeight={600}>
              Workflow hooks
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 520 }}>
              Hooks registered for this site. Delete a hook to stop delivery callbacks.
            </Typography>
          </Stack>
          <Paper
            variant="outlined"
            sx={{
              width: '100%',
              borderRadius: 2,
              overflow: 'hidden',
              textAlign: 'left'
            }}
          >
            <List dense disablePadding sx={{ maxHeight: 'min(60vh, 480px)', overflowY: 'auto', scrollbarWidth: 'thin' }}>
              {hooks.items &&
                Object.values(hooks.items).map((hook, hookIndex) => {
                  return (
                    <ListItem
                      key={hook.id}
                      divider
                      secondaryAction={
                        <IconButton
                          edge="end"
                          aria-label="delete"
                          onClick={() => {
                            handleDeleteHook(hook.id);
                          }}
                        >
                          <DeleteOutlineRoundedIcon />
                        </IconButton>
                      }
                    >
                      <ListItemAvatar>
                        <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36 }}>
                          <PhishingRoundedIcon fontSize="small" />
                        </Avatar>
                      </ListItemAvatar>
                      <ListItemText
                        primary={hook.description}
                        secondary={hook.callbackURL}
                        primaryTypographyProps={{ variant: 'body2', fontWeight: 500 }}
                        secondaryTypographyProps={{ variant: 'caption', sx: { wordBreak: 'break-all' } }}
                      />
                    </ListItem>
                  );
                })}
            </List>
          </Paper>
        </Stack>
      </Container>

      <Dialog open={addHookOpen} onClose={handleCloseDialog} fullWidth maxWidth="sm">
        <DialogTitle>Add Hook</DialogTitle>
        <DialogContent>
          <TextField id="hook-description" label="Hook Description" variant="outlined" fullWidth margin="normal" />
        </DialogContent>
        <DialogActions>
          <Button onClick={handleCloseDialog}>Cancel</Button>
          <Button onClick={handleSubmitAddHook}>Add</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default HookConsole;
