import { ChildProcess, spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { getCaptureHelper } from './helpers.js';
import type { FrameMeta, CaptureStatus } from './types.js';

export class CaptureStream extends EventEmitter {
  private proc: ChildProcess | null = null;
  private buffer: Buffer = Buffer.alloc(0);
  private encoding = false;
  private meta: FrameMeta | null = null;
  private status: CaptureStatus = 'stopped';

  constructor() {
    super();
  }

  start(): void {
    if (this.proc) return;

    const helperBin = getCaptureHelper();
    this.proc = spawn(helperBin, [], { stdio: ['ignore', 'pipe', 'pipe'] });
    this.buffer = Buffer.alloc(0);
    this.status = 'starting';
    this.emit('status', 'starting');

    this.proc.stderr!.on('data', (chunk: Buffer) => {
      const lines = chunk.toString('utf-8').split('\n');
      for (const line of lines) {
        if (!line.includes('[sim-capture]')) continue;
        try {
          const jsonStr = line.replace(/\[sim-capture\]\s*/, '').trim();
          const event = JSON.parse(jsonStr);
          if (event.type === 'stream-started') {
            this.meta = {
              pixelWidth: event.pixelWidth,
              pixelHeight: event.pixelHeight,
              pointWidth: event.pointWidth,
              pointHeight: event.pointHeight,
              scale: event.scale,
              deviceUDID: event.deviceUDID,
              deviceName: event.deviceName,
            };
            this.status = 'running';
            this.emit('status', 'running');
            this.emit('meta', this.meta);
          }
        } catch {
          // ignore non-JSON stderr lines
        }
      }
    });

    this.proc.stdout!.on('data', (chunk: Buffer) => {
      this.buffer = Buffer.concat([this.buffer, chunk]);
      this.consumeFrames();
    });

    this.proc.on('exit', (code) => {
      this.proc = null;
      this.buffer = Buffer.alloc(0);
      this.status = 'stopped';
      this.emit('status', code === 0 ? 'stopped' : 'error');
    });

    this.proc.on('error', (err) => {
      this.proc = null;
      this.status = 'error';
      this.emit('status', 'error');
      this.emit('error', err);
    });
  }

  stop(): void {
    if (this.proc) {
      this.proc.kill('SIGTERM');
      this.proc = null;
    }
    this.buffer = Buffer.alloc(0);
    this.status = 'stopped';
  }

  getStatus(): CaptureStatus {
    return this.status;
  }

  getMeta(): FrameMeta | null {
    return this.meta;
  }

  private consumeFrames(): void {
    while (this.buffer.length >= 4) {
      if (this.encoding) return; // drop-frame guard

      const frameLen = this.buffer.readUInt32BE(0);
      if (frameLen > 10_000_000) {
        // corrupted framing — reset buffer
        this.buffer = Buffer.alloc(0);
        return;
      }

      if (this.buffer.length < 4 + frameLen) return; // incomplete frame

      this.encoding = true;
      const jpeg = this.buffer.subarray(4, 4 + frameLen);
      this.buffer = this.buffer.subarray(4 + frameLen);
      this.encoding = false;

      this.emit('frame', Buffer.from(jpeg));
    }
  }

  destroy(): void {
    this.stop();
    this.removeAllListeners();
  }
}