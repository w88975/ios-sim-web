import { ChildProcess, spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { getInputHelper } from './helpers.js';
import type { TouchPhase, ButtonName } from './types.js';

interface TouchEvent {
  type: 'touch';
  phase: TouchPhase;
  x: number;
  y: number;
}

interface TapEvent {
  type: 'tap';
  x: number;
  y: number;
  hold?: number;
}

interface ButtonEvent {
  type: 'button';
  name: ButtonName;
  phase: 'down' | 'up';
}

interface ButtonTapEvent {
  type: 'button-tap';
  name: ButtonName;
}

type InputEvent = TouchEvent | TapEvent | ButtonEvent | ButtonTapEvent;

export class InputController extends EventEmitter {
  private proc: ChildProcess | null = null;

  constructor() {
    super();
  }

  start(): void {
    if (this.proc) return;

    const helperBin = getInputHelper();
    this.proc = spawn(helperBin, [], { stdio: ['pipe', 'ignore', 'pipe'] });

    this.proc.stderr!.on('data', (chunk: Buffer) => {
      // log helper errors for debugging
      const lines = chunk.toString('utf-8').split('\n');
      for (const line of lines) {
        if (line.includes('[sim-input]')) {
          try {
            const jsonStr = line.replace(/\[sim-input\]\s*/, '').trim();
            const event = JSON.parse(jsonStr);
            this.emit('log', event);
          } catch {
            // ignore
          }
        }
      }
    });

    this.proc.on('exit', () => {
      this.proc = null;
    });

    this.proc.on('error', (err) => {
      this.proc = null;
      this.emit('error', err);
    });
  }

  stop(): void {
    if (this.proc) {
      this.proc.kill('SIGTERM');
      this.proc = null;
    }
  }

  sendTouch(phase: TouchPhase, x: number, y: number): void {
    this.write({ type: 'touch', phase, x, y });
  }

  sendTap(x: number, y: number, hold: number = 150): void {
    this.write({ type: 'tap', x, y, hold });
  }

  sendButton(name: ButtonName, phase: 'down' | 'up'): void {
    this.write({ type: 'button', name, phase });
  }

  sendButtonTap(name: ButtonName): void {
    this.write({ type: 'button-tap', name });
  }

  private write(event: InputEvent): void {
    if (!this.proc) {
      this.start();
    }
    if (!this.proc) return;
    const stdin = this.proc.stdin;
    if (!stdin) return;
    const line = JSON.stringify(event) + '\n';
    try {
      stdin.write(line);
    } catch {
      // helper not ready
    }
  }

  destroy(): void {
    this.stop();
    this.removeAllListeners();
  }
}