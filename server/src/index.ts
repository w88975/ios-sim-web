import express from 'express';
import cors from 'cors';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer } from 'http';
import { IOSSimulatorCore } from 'node-ios-simulator-core';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = parseInt(process.env.PORT || '3001', 10);

const core = new IOSSimulatorCore();
const app = express();
app.use(cors());
app.use(express.json());

const webDistPath = join(__dirname, '..', 'web', 'dist');
app.use(express.static(webDistPath));

// Pipe capture frames → WebSocket as raw JPEG blobs
let frameCount = 0;
core.on('frame', (frame: Buffer) => {
  frameCount++;
  if (frameCount % 100 === 1) console.log('[server] Frame received, size:', frame.length, 'count:', frameCount);
  for (const client of wssClients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(frame);
    }
  }
});

// ── REST API ──────────────────────────────────────────────────────
app.get('/api/preflight', async (_req, res) => {
  const result = await core.preflight();
  res.json(result);
});

app.get('/api/devices', async (_req, res) => {
  try {
    const devices = await core.listDevices();
    res.json(devices);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/boot', async (req, res) => {
  const { udid } = req.body;
  if (!udid) return res.status(400).json({ error: 'udid required' });
  try {
    await core.bootDevice(udid);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/shutdown', async (req, res) => {
  const { udid } = req.body;
  if (!udid) return res.status(400).json({ error: 'udid required' });
  try {
    await core.shutdownDevice(udid);
    res.json({ ok: true });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/capture-status', (_req, res) => {
  res.json({ status: core.getCaptureStatus(), meta: core.getCaptureMeta() });
});

// ── WebSocket: control commands ────────────────────
const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });
const wssClients = new Set<WebSocket>();

wss.on('connection', (ws) => {
  console.log('[server] Client connected');
  wssClients.add(ws);

  const onCaptureStatus = (status: string) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'captureStatus', data: status }));
    }
  };
  const onMeta = (meta: any) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'meta', data: meta }));
    }
  };
  const onError = (err: Error) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'error', data: err.message }));
    }
  };

  core.on('captureStatus', onCaptureStatus);
  core.on('meta', onMeta);
  core.on('error', onError);

  // Send existing meta if available
  const existingMeta = core.getCaptureMeta();
  if (existingMeta) {
    ws.send(JSON.stringify({ type: 'meta', data: existingMeta }));
  }

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      switch (msg.type) {
        case 'touch':
          core.sendTouch(msg.phase, msg.x, msg.y);
          break;
        case 'tap':
          core.sendTap(msg.x, msg.y, msg.hold);
          break;
        case 'button':
          core.sendButton(msg.name, msg.phase);
          break;
        case 'button-tap':
          core.sendButtonTap(msg.name);
          break;
        case 'startCapture':
          core.startCapture();
          core.startInput();
          break;
        case 'stopCapture':
          core.stopCapture();
          core.stopInput();
          break;
        case 'boot':
          core.bootDevice(msg.udid).catch(e => {
            ws.send(JSON.stringify({ type: 'error', data: e.message }));
          });
          break;
        case 'shutdown':
          core.shutdownDevice(msg.udid).catch(e => {
            ws.send(JSON.stringify({ type: 'error', data: e.message }));
          });
          break;
      }
    } catch {
      // ignore malformed messages
    }
  });

  ws.on('close', () => {
    console.log('[server] Client disconnected');
    wssClients.delete(ws);
    core.off('captureStatus', onCaptureStatus);
    core.off('meta', onMeta);
    core.off('error', onError);
  });
});

// ── Start ─────────────────────────────────────────────────────────
server.listen(PORT, () => {
  console.log(`[server] iOS Simulator Web Server running at http://localhost:${PORT}`);
  console.log(`[server] Video + Control WebSocket: ws://localhost:${PORT}/ws`);
});