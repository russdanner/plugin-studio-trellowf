import * as React from 'react';
import { useEffect, useState } from 'react';
import { Dispatch } from 'redux';
import { useDispatch } from 'react-redux';
import { Box, Button, List, ListItem, Typography, Container, Stack } from '@mui/material';
import { HashRouter, Link, Route, Switch } from 'react-router-dom';
import GlobalState from '@craftercms/studio-ui/models/GlobalState';
import {
  blockUI,
  showSystemNotification,
  showEditItemSuccessNotification,
  unblockUI
} from '@craftercms/studio-ui/state/actions/system';

import IconButton, { IconButtonProps } from '@mui/material/IconButton';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';

import ListItemAvatar from '@mui/material/ListItemAvatar';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Avatar from '@mui/material/Avatar';
import PhishingRoundedIcon from '@mui/icons-material/PhishingRounded';

import { batchActions } from '@craftercms/studio-ui/state/actions/misc';
import { useSelection } from '@craftercms/studio-ui/hooks/useSelection';

import { reloadDetailedItem } from '@craftercms/studio-ui/state/actions/content';
import { showEditDialog, showPreviewDialog } from '@craftercms/studio-ui/state/actions/dialogs';
import { isImage } from '@craftercms/studio-ui/utils/content';
//import { isPreviewable, isVideo } from '@craftercms/studio-ui/components/PathNavigator/utils';
import { fetchSandboxItem } from '@craftercms/studio-ui/services/content';

import HookConsole from './HookConsole';

function Hooks(props) {
  return <HookConsole />;
}

function handlePreviewRequest(sandboxItem, { siteId, contentId, authoringBase, setStatusMessage, dispatch }) {
  if (sandboxItem.systemType === 'page') {
    // content item is a page
    let pageUrl = contentId.replace('/site/website/', '').replace('index.xml', '').replace('.xml', '.html');
    window.location.href = '/studio/preview#/?page=' + pageUrl + '&site=' + siteId;
  } else if (sandboxItem.systemType === 'component' || sandboxItem.systemType === 'levelDescriptor') {
    // content item is a component
    dispatch(
      showEditDialog({
        site: siteId,
        path: contentId,
        authoringBase: authoringBase,
        readonly: true
      })
    );
  } else if (sandboxItem.systemType === 'asset') {
    // content item is a component
    if (isImage(sandboxItem)) {
      // invoke isImage
      dispatch(
        showPreviewDialog({
          site: siteId,
          type: 'image',
          url: contentId,
          authoringBase: authoringBase
        })
      );
    } else if (contentId.endsWith('.mp4')) {
      //isVideo(sandboxItem)){
      dispatch(
        showPreviewDialog({
          site: siteId,
          type: 'video',
          url: contentId,
          authoringBase: authoringBase
        })
      );
    } else {
      // assume it's just a file of sorts
      // what can I call to clean up these decisions?
      dispatch(
        showPreviewDialog({
          site: siteId,
          type: 'editor',
          url: contentId,
          authoringBase: authoringBase
        })
      );
    }
  } else {
    setStatusMessage("Oops, we don't know how to preview this type of content item.");
  }
}

function CrafterWfAppPage(props) {
  return (
    <Container maxWidth="sm" sx={{ py: 6, px: 2 }}>
      <Stack spacing={2} alignItems="center" textAlign="center">
        <Box
          component="img"
          src="/studio/static-assets/images/content_creation.svg"
          alt=""
          sx={{ width: 'min(240px, 80%)', opacity: 0.95 }}
        />
        <Typography variant="h5" component="h1" fontWeight={600}>
          Crafter Workflow
        </Typography>
        <Typography variant="body1" color="text.secondary">
          {props.message}
        </Typography>
      </Stack>
    </Container>
  );
}

function Preview(props) {
  // example url:
  // <STUDIO_SERVE>/studio/plugin?site=t5&type=apps&pluginId=org.rd.plugin.crafterwf&name=crafterwf&file=cb2.js#/preview?contentId=/site/website/crafter-level-descriptor.level.xml
  const {
    match: { params },
    location: { search }
  } = props;

  const searchArgs = new URLSearchParams(search);
  const contentId = searchArgs.get('contentId');
  const siteId = searchArgs.get('siteId');
  const dispatch = useDispatch();
  const authoringBase = useSelection((state) => state.env.authoringBase);
  const [statusMessage, setStatusMessage] = useState('We are processing your request :)');
  const [item, setItem] = useState(null);

  if (!siteId || !contentId) {
    setStatusMessage('siteId and contentId are required parameters for preview.');
  } else {
    useEffect(() => {
      let params = { siteId, contentId, authoringBase, setStatusMessage, dispatch };

      fetchSandboxItem(siteId, contentId, { castAsDetailedItem: true }).subscribe({
        next(sandboxItem) {
          setItem(sandboxItem);
          handlePreviewRequest(sandboxItem, params);
        },
        error() {
          setStatusMessage("Oops! We can't find the content you are looking for.");
        }
      });
    }, [siteId, contentId, authoringBase, setStatusMessage, dispatch]);
  }

  return <CrafterWfAppPage message={statusMessage} />;
}

function Index() {
  return <CrafterWfAppPage message="We don't recognize that URL. Open the board from the Tools panel or use a valid preview link." />;
}

function App() {
  return (
    <HashRouter>
      <Switch>
        <Route path="/preview/:arg1?" component={Preview} />
        <Route path="/hooks" component={Hooks} />
        <Route path="/" exact component={Index} />
      </Switch>
    </HashRouter>
  );
}

export default App;
