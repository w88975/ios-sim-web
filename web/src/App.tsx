import { useState, useEffect } from 'react';
import { useWebSocket } from './hooks/useWebSocket.js';
import PreflightCheck from './components/PreflightCheck.js';
import DevicePicker from './components/DevicePicker.js';
import SimulatorMirror from './components/SimulatorMirror.js';
import Toolbar from './components/Toolbar.js';
import type { Device, PreflightResult, FrameMeta, CaptureStatus } from './hooks/useWebSocket.js';

export default function App() {
  const ws = useWebSocket();
  const [preflight, setPreflight] = useState<PreflightResult | null>(null);
  const [devices, setDevices] = useState<Device[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<Device | null>(null);
  const [captureStatus, setCaptureStatus] = useState<CaptureStatus>('stopped');
  const [meta, setMeta] = useState<FrameMeta | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);

  // Preflight check on mount
  useEffect(() => {
    fetch('/api/preflight')
      .then(r => r.json())
      .then(setPreflight)
      .catch(() => setPreflight({ ok: false, reason: 'network', message: 'Cannot connect to server' }));
  }, []);

  // Fetch device list
  useEffect(() => {
    if (!preflight?.ok) return;
    fetch('/api/devices')
      .then(r => r.json())
      .then(setDevices)
      .catch(() => {});
  }, [preflight]);

  // Refresh devices periodically
  useEffect(() => {
    if (!preflight?.ok) return;
    const interval = setInterval(() => {
      fetch('/api/devices')
        .then(r => r.json())
        .then(setDevices)
        .catch(() => {});
    }, 5000);
    return () => clearInterval(interval);
  }, [preflight]);

  // Auto-select booted device
  useEffect(() => {
    const booted = devices.find(d => d.state === 'Booted');
    if (booted && !selectedDevice) {
      setSelectedDevice(booted);
    }
  }, [devices]);

  // Listen for WS control messages
  useEffect(() => {
    ws.onCaptureStatus((s) => setCaptureStatus(s));
    ws.onMeta((m) => setMeta(m));
  }, [ws]);

  if (!preflight) {
    return (
      <div className="app">
        <div className="mirror-area">
          <div className="loading-spinner" />
        </div>
      </div>
    );
  }

  if (!preflight.ok) {
    return (
      <div className="app">
        <PreflightCheck result={preflight} />
      </div>
    );
  }

  const handleBoot = async (udid: string) => {
    try {
      await fetch('/api/boot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ udid }) });
      // Refresh devices after boot
      const r = await fetch('/api/devices');
      const newDevices = await r.json();
      setDevices(newDevices);
      const booted = newDevices.find((d: Device) => d.udid === udid);
      if (booted) setSelectedDevice(booted);
    } catch { /* ignore */ }
  };

  const handleShutdown = async (udid: string) => {
    try {
      await fetch('/api/shutdown', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ udid }) });
      setIsCapturing(false);
      const r = await fetch('/api/devices');
      setDevices(await r.json());
      setSelectedDevice(null);
    } catch { /* ignore */ }
  };

  const handleStartCapture = () => {
    ws.send({ type: 'startCapture' });
    setIsCapturing(true);
  };

  const handleStopCapture = () => {
    ws.send({ type: 'stopCapture' });
    setIsCapturing(false);
  };

  const handleScreenshot = async () => {
    try {
      const r = await fetch('/api/screenshot', { method: 'POST' });
      const data = await r.json();
      alert(`Screenshot saved: ${data.path}`);
    } catch { /* ignore */ }
  };

  const handleHome = () => ws.send({ type: 'button-tap', name: 'home' });
  const handleLock = () => ws.send({ type: 'button-tap', name: 'lock' });
  const handleSiri = () => ws.send({ type: 'button-tap', name: 'siri' });

  return (
    <div className="app">
      <div className="header">
        <h1>iOS Simulator Control</h1>
        <div className="header-info">
          {meta ? `${meta.deviceName} (${meta.pointWidth}x${meta.pointHeight})` : 'No device connected'}
        </div>
      </div>
      <div className="main">
        <DevicePicker
          devices={devices}
          selectedDevice={selectedDevice}
          onBoot={handleBoot}
          onShutdown={handleShutdown}
          onSelect={setSelectedDevice}
        />
        <SimulatorMirror
          ws={ws}
          isCapturing={isCapturing}
          captureStatus={captureStatus}
        />
      </div>
      <Toolbar
        isCapturing={isCapturing}
        captureStatus={captureStatus}
        wsConnected={ws.isConnected()}
        onStartCapture={handleStartCapture}
        onStopCapture={handleStopCapture}
        onScreenshot={handleScreenshot}
        onHome={handleHome}
        onLock={handleLock}
        onSiri={handleSiri}
      />
    </div>
  );
}