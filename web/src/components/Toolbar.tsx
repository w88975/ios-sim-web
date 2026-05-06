import type { CaptureStatus } from '../hooks/useWebSocket.js';

interface Props {
  isCapturing: boolean;
  captureStatus: CaptureStatus;
  wsConnected: boolean;
  onStartCapture: () => void;
  onStopCapture: () => void;
  onScreenshot: () => void;
  onHome: () => void;
  onLock: () => void;
  onSiri: () => void;
}

export default function Toolbar({
  isCapturing,
  captureStatus,
  wsConnected,
  onStartCapture,
  onStopCapture,
  onScreenshot,
  onHome,
  onLock,
  onSiri,
}: Props) {
  return (
    <div className="toolbar">
      {isCapturing ? (
        <button className="toolbar-btn danger" onClick={onStopCapture}>
          Stop Capture
        </button>
      ) : (
        <button className="toolbar-btn primary" onClick={onStartCapture}>
          Start Capture
        </button>
      )}

      {isCapturing && (
        <>
          <button className="toolbar-btn" onClick={onScreenshot}>Screenshot</button>
          <button className="toolbar-btn" onClick={onHome}>Home</button>
          <button className="toolbar-btn" onClick={onLock}>Lock</button>
          <button className="toolbar-btn" onClick={onSiri}>Siri</button>
        </>
      )}

      <div className={`toolbar-status ${wsConnected ? 'connected' : 'disconnected'}`}>
        {wsConnected ? 'Connected' : 'Disconnected'}
        {isCapturing && ` | ${captureStatus}`}
      </div>
    </div>
  );
}