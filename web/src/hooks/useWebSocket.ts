import { useRef, useEffect } from 'react';

export interface WSMessage {
  type: string;
  [key: string]: any;
}

export type CaptureStatus = 'compiling' | 'starting' | 'running' | 'stopped' | 'error';

export interface Device {
  udid: string;
  name: string;
  state: string;
  isAvailable: boolean;
  runtime: { name: string; version: string };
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

type StatusCallback = (status: CaptureStatus) => void;
type MetaCallback = (meta: FrameMeta) => void;
type ErrorCallback = (msg: string) => void;

export class WebSocketManager {
  private ws: WebSocket | null = null;
  private statusCallbacks: StatusCallback[] = [];
  private metaCallbacks: MetaCallback[] = [];
  private errorCallbacks: ErrorCallback[] = [];
  private _connected = false;

  connect(): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return;

    const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${location.host}/ws`;
    this.ws = new WebSocket(url);
    this.ws.binaryType = 'arraybuffer';

    this.ws.onopen = () => {
      this._connected = true;
    };

    this.ws.onclose = () => {
      this._connected = false;
      setTimeout(() => this.connect(), 3000);
    };

    this.ws.onerror = () => {
      this._connected = false;
    };

    this.ws.onmessage = (event) => {
      if (event.data instanceof ArrayBuffer) {
        // Binary JPEG frame — dispatch to SimulatorMirror
        const customEvent = new CustomEvent('ws-video', { detail: event.data });
        window.dispatchEvent(customEvent);
      } else {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'captureStatus') this.statusCallbacks.forEach(cb => cb(msg.data));
          if (msg.type === 'meta') this.metaCallbacks.forEach(cb => cb(msg.data));
          if (msg.type === 'error') this.errorCallbacks.forEach(cb => cb(msg.data));
        } catch { /* ignore */ }
      }
    };
  }

  send(msg: WSMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  isConnected(): boolean {
    return this._connected;
  }

  onCaptureStatus(cb: StatusCallback): void { this.statusCallbacks.push(cb); }
  onMeta(cb: MetaCallback): void { this.metaCallbacks.push(cb); }
  onError(cb: ErrorCallback): void { this.errorCallbacks.push(cb); }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

export function useWebSocket(): WebSocketManager {
  const managerRef = useRef<WebSocketManager>(new WebSocketManager());

  useEffect(() => {
    const mgr = managerRef.current;
    mgr.connect();
    return () => mgr.disconnect();
  }, []);

  return managerRef.current;
}