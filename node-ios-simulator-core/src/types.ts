export type TouchPhase = 'down' | 'move' | 'up';
export type ButtonName = 'home' | 'lock' | 'side' | 'siri';
export type CaptureStatus = 'compiling' | 'starting' | 'running' | 'stopped' | 'error';

export interface DeviceRuntime {
  name: string;
  version: string;
  buildVersion: string;
  identifier: string;
}

export interface Device {
  deviceTypeIdentifier: string;
  name: string;
  udid: string;
  state: 'Booted' | 'Shutdown' | 'ShuttingDown' | 'Creating';
  runtime: DeviceRuntime;
  isAvailable: boolean;
}

export interface PreflightResult {
  ok: boolean;
  reason?: string;
  message?: string;
  hint?: string;
}

export interface FrameMeta {
  pixelWidth: number;
  pixelHeight: number;
  pointWidth: number;
  pointHeight: number;
  scale: number;
  deviceUDID: string;
  deviceName: string;
}

export interface SimctlResult {
  devices: Record<string, Device[]>;
  runtimes: DeviceRuntime[];
  devicetypes: Array<{
    name: string;
    identifier: string;
    productFamily: string;
  }>;
}