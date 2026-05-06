import { EventEmitter } from 'node:events';
import { preflight } from './preflight.js';
import { listDevices, getBootedDevices, bootDevice, shutdownDevice, takeScreenshot } from './device-manager.js';
import { CaptureStream } from './capture.js';
import { InputController } from './input.js';
import type { Device, PreflightResult, FrameMeta, CaptureStatus, TouchPhase, ButtonName } from './types.js';

export class IOSSimulatorCore extends EventEmitter {
  private capture: CaptureStream;
  private input: InputController;
  private _preflightResult: PreflightResult | null = null;

  constructor() {
    super();
    this.capture = new CaptureStream();
    this.input = new InputController();

    this.capture.on('frame', (frame: Buffer) => this.emit('frame', frame));
    this.capture.on('meta', (meta: FrameMeta) => this.emit('meta', meta));
    this.capture.on('status', (status: CaptureStatus) => this.emit('captureStatus', status));
    this.capture.on('error', (err: Error) => this.emit('error', err));
  }

  async preflight(): Promise<PreflightResult> {
    this._preflightResult = preflight();
    return this._preflightResult;
  }

  async listDevices(): Promise<Device[]> {
    return listDevices();
  }

  async getBootedDevices(): Promise<Device[]> {
    return getBootedDevices();
  }

  async bootDevice(udid: string): Promise<void> {
    return bootDevice(udid);
  }

  async shutdownDevice(udid: string): Promise<void> {
    return shutdownDevice(udid);
  }

  async takeScreenshot(destPath?: string): Promise<string> {
    return takeScreenshot(destPath);
  }

  startCapture(): void {
    this.capture.start();
  }

  stopCapture(): void {
    this.capture.stop();
  }

  getCaptureStatus(): CaptureStatus {
    return this.capture.getStatus();
  }

  getCaptureMeta(): FrameMeta | null {
    return this.capture.getMeta();
  }

  startInput(): void {
    this.input.start();
  }

  stopInput(): void {
    this.input.stop();
  }

  sendTouch(phase: TouchPhase, x: number, y: number): void {
    this.input.sendTouch(phase, x, y);
  }

  sendTap(x: number, y: number, hold?: number): void {
    this.input.sendTap(x, y, hold ?? 150);
  }

  sendButton(name: ButtonName, phase: 'down' | 'up'): void {
    this.input.sendButton(name, phase);
  }

  sendButtonTap(name: ButtonName): void {
    this.input.sendButtonTap(name);
  }

  destroy(): void {
    this.capture.destroy();
    this.input.destroy();
    this.removeAllListeners();
  }
}