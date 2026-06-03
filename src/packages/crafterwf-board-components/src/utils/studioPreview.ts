import { useSelector } from 'react-redux';

/** Avoid bundling studio-ui useSelection (uses import.meta.env, breaks plugin load). */
export function usePreviewContentPath(): string | undefined {
  return useSelector((state: { preview?: { guest?: { path?: string } } }) => state.preview?.guest?.path);
}

export function buildOpenIcePanelAction(title: string, panelWidgetId: string) {
  const craftercms = (window as any).craftercms;
  const { createAction } = craftercms.libs.ReduxToolkit;
  const { createToolsPanelPage, createWidgetDescriptor } = craftercms.utils.state;
  const batchActions = createAction('BATCH_ACTIONS');
  const setPreviewEditMode = createAction('EDIT_MODE_CHANGED');
  const pushIcePanelPage = createAction('PUSH_ICE_PANEL_PAGE');

  return batchActions([
    setPreviewEditMode({ editMode: true }),
    pushIcePanelPage(
      createToolsPanelPage(title, [createWidgetDescriptor({ id: panelWidgetId })], 'icePanel')
    )
  ]);
}

/** @deprecated Use buildOpenIcePanelAction */
export function buildOpenCommentsIcePanelAction(title: string, panelWidgetId: string) {
  return buildOpenIcePanelAction(title, panelWidgetId);
}
