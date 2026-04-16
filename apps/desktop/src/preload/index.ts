import type {
  ShipcutAPI,
  ShipcutMonitorEntry,
  TerminalDataEvent,
  TerminalExitEvent,
} from '@shipcut/shared';
import { contextBridge, ipcRenderer } from 'electron';

const api: ShipcutAPI = {
  invoke(channel, args) {
    return ipcRenderer.invoke(channel, args);
  },
  onMonitorEntry(listener: (payload: ShipcutMonitorEntry) => void) {
    const handler = (_event: Electron.IpcRendererEvent, payload: ShipcutMonitorEntry) => {
      listener(payload);
    };
    ipcRenderer.on('monitor:entry', handler);
    return () => ipcRenderer.removeListener('monitor:entry', handler);
  },
  onTerminalData(listener: (payload: TerminalDataEvent) => void) {
    const handler = (_event: Electron.IpcRendererEvent, payload: TerminalDataEvent) => {
      listener(payload);
    };
    ipcRenderer.on('terminal:data', handler);
    return () => ipcRenderer.removeListener('terminal:data', handler);
  },
  onTerminalExit(listener: (payload: TerminalExitEvent) => void) {
    const handler = (_event: Electron.IpcRendererEvent, payload: TerminalExitEvent) => {
      listener(payload);
    };
    ipcRenderer.on('terminal:exit', handler);
    return () => ipcRenderer.removeListener('terminal:exit', handler);
  },
};

contextBridge.exposeInMainWorld('shipcut', api);
