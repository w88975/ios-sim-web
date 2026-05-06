import { ChildProcess, spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';

export class H264Encoder extends EventEmitter {
  private proc: ChildProcess | null = null;
  private inputBuffer: Buffer[] = [];

  start(fps: number = 30): void {
    if (this.proc) return;

    this.proc = spawn('ffmpeg', [
      '-f', 'image2pipe',
      '-framerate', String(fps),
      '-vcodec', 'mjpeg',
      '-i', 'pipe:0',
      '-vcodec', 'libx264',
      '-profile:v', 'baseline',
      '-level', '3.1',
      '-preset', 'ultrafast',
      '-tune', 'zerolatency',
      '-g', String(fps * 2),
      '-keyint_min', String(fps),
      '-b:v', '2000k',
      '-f', 'mp4',
      '-movflags', 'frag_keyframe+empty_moov+default_base_moof+isml',
      '-an',
      'pipe:1',
    ], {
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const proc = this.proc;
    const stdin = proc.stdin;

    // Flush any buffered JPEG frames
    if (this.inputBuffer.length > 0 && stdin) {
      for (const frame of this.inputBuffer) {
        stdin.write(frame);
      }
      this.inputBuffer = [];
    }

    // Read fMP4 chunks from FFmpeg stdout
    const stdout = proc.stdout!;
    const stderr = proc.stderr!;

    stdout.on('data', (chunk: Buffer) => {
      this.emit('data', chunk);
    });

    stderr.on('data', (chunk: Buffer) => {
      const lines = chunk.toString().split('\n');
      for (const line of lines) {
        if (line.includes('Error') || line.includes('error')) {
          console.error('[h264-encoder] FFmpeg:', line.trim());
        }
      }
    });

    proc.on('exit', (code) => {
      console.log('[h264-encoder] FFmpeg exited with code', code);
      this.proc = null;
    });

    proc.on('error', (err) => {
      console.error('[h264-encoder] FFmpeg spawn error:', err);
      this.proc = null;
    });
  }

  feedFrame(jpeg: Buffer): void {
    const proc = this.proc;
    if (proc) {
      const stdin = proc.stdin;
      if (stdin && stdin.writable) {
        stdin.write(jpeg);
      } else {
        this.inputBuffer.push(jpeg);
      }
    } else {
      this.inputBuffer.push(jpeg);
    }
  }

  stop(): void {
    const proc = this.proc;
    if (proc) {
      try { proc.stdin?.end(); } catch {}
      setTimeout(() => {
        if (this.proc) {
          this.proc.kill('SIGTERM');
          this.proc = null;
        }
      }, 500);
    }
    this.inputBuffer = [];
  }

  destroy(): void {
    this.stop();
    this.removeAllListeners();
  }
}