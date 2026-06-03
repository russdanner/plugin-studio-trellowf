import * as React from 'react';
import { useEffect, useState, SyntheticEvent } from 'react';

import { Box, Tab, Tabs, Typography } from '@mui/material';

import useActiveSiteId from '@craftercms/studio-ui/hooks/useActiveSiteId';
import { getSchemaStatus } from '../../api/adminApi';
import GeneralTab from './GeneralTab';
import WorkflowsTab from './WorkflowsTab';
import AuditLogTab from './AuditLogTab';

export interface ProjectToolsConfigurationProps {
  onMinimize?: () => void;
  onMaximize?: () => void;
  mountMode?: string;
  embedded?: boolean;
}

type ProjectToolsTab = 'general' | 'workflows' | 'audit';

function useInlineProjectToolsShell(props: ProjectToolsConfigurationProps): boolean {
  return typeof props.onMinimize === 'function' || props.mountMode === 'page';
}

function ProjectToolsConfigurationPanel() {
  const siteId = useActiveSiteId();
  const [tab, setTab] = useState<ProjectToolsTab>('general');
  const [schemaReady, setSchemaReady] = useState(false);

  useEffect(() => {
    if (!siteId) {
      return;
    }
    getSchemaStatus(siteId).subscribe({
      next: (response) => {
        if (response.response.result?.installed) {
          setSchemaReady(true);
        }
      }
    });
  }, [siteId]);

  const handleTabChange = (_: SyntheticEvent, value: ProjectToolsTab) => {
    setTab(value);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        flex: 1,
        height: '100%'
      }}
    >
      <Box sx={{ flexShrink: 0, px: 2, pt: 1.5, borderBottom: 1, borderColor: 'divider' }}>
        <Typography variant="h6" sx={{ mb: 1 }}>
          Crafter Workflow
        </Typography>
        <Tabs value={tab} onChange={handleTabChange} variant="scrollable" scrollButtons="auto">
          <Tab label="General" value="general" />
          <Tab label="Workflows" value="workflows" disabled={!schemaReady} />
          <Tab label="Audit Log" value="audit" disabled={!schemaReady} />
        </Tabs>
      </Box>

      <Box sx={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        {tab === 'general' && <GeneralTab onSchemaReady={() => setSchemaReady(true)} />}
        {tab === 'workflows' && <WorkflowsTab schemaReady={schemaReady} />}
        {tab === 'audit' && <AuditLogTab schemaReady={schemaReady} />}
      </Box>
    </Box>
  );
}

/**
 * Project Tools admin panel for Crafter Workflow (General + Workflows tabs).
 * Renders inline when mounted from Site Tools; legacy isolated mounts still work.
 */
export default function ProjectToolsConfiguration(props: ProjectToolsConfigurationProps) {
  const inlineShell = useInlineProjectToolsShell(props);

  if (inlineShell) {
    return <ProjectToolsConfigurationPanel />;
  }

  return (
    <Box sx={{ p: 2 }}>
      <ProjectToolsConfigurationPanel />
    </Box>
  );
}
