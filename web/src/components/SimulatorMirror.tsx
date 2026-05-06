import { useRef, useEffect, useCallback } from 'react';
import type { WebSocketManager, CaptureStatus } from '../hooks/useWebSocket.js';

interface Props {
  ws: WebSocketManager;
  isCapturing: boolean;
  captureStatus: CaptureStatus;
}

export default function SimulatorMirror({ ws, isCapturing, captureStatus }: Props) {
  const imgRef = useRef<HTMLImageElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  // Handle binary JPEG frames from WebSocket
  useEffect(() => {
    const handleVideoData = (event: CustomEvent) => {
      const data = event.detail as ArrayBuffer;

      // Revoke previous blob URL
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }

      const blob = new Blob([data], { type: 'image/jpeg' });
      const url = URL.createObjectURL(blob);
      blobUrlRef.current = url;

      if (imgRef.current) {
        imgRef.current.src = url;
      }
    };

    window.addEventListener('ws-video', handleVideoData as EventListener);
    return () => {
      window.removeEventListener('ws-video', handleVideoData as EventListener);
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  const getCoords = useCallback((e: React.PointerEvent<HTMLImageElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return { x: (e.clientX - rect.left) / rect.width, y: (e.clientY - rect.top) / rect.height };
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLImageElement>) => {
    const { x, y } = getCoords(e);
    ws.send({ type: 'touch', phase: 'down', x, y });
    e.currentTarget.setPointerCapture(e.pointerId);
  }, [ws, getCoords]);

  const handlePointerMove = useCallback((e: React.PointerEvent<HTMLImageElement>) => {
    if (e.buttons === 0) return;
    const { x, y } = getCoords(e);
    ws.send({ type: 'touch', phase: 'move', x, y });
  }, [ws, getCoords]);

  const handlePointerUp = useCallback((e: React.PointerEvent<HTMLImageElement>) => {
    const { x, y } = getCoords(e);
    ws.send({ type: 'touch', phase: 'up', x, y });
    e.currentTarget.releasePointerCapture(e.pointerId);
  }, [ws, getCoords]);

  const showPlaceholder = !isCapturing || captureStatus === 'stopped';
  const showLoading = captureStatus === 'compiling' || captureStatus === 'starting';

  return (
    <div className="mirror-area">
      <img
        ref={imgRef}
        className="mirror-img"
        style={{ display: showPlaceholder || showLoading ? 'none' : 'block' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onDragStart={(e) => e.preventDefault()}
        draggable={false}
        alt="iOS Simulator"
      />
      {showPlaceholder && (
        <div className="placeholder">
          <div className="placeholder-icon">📱</div>
          <div className="placeholder-text">No simulator connected</div>
          <div className="placeholder-hint">Boot a device and start capture to begin</div>
        </div>
      )}
      {showLoading && (
        <div className="placeholder">
          <div className="loading-spinner" />
          <div className="placeholder-text">
            {captureStatus === 'compiling' ? 'Compiling capture helper...' : 'Starting capture...'}
          </div>
        </div>
      )}
    </div>
  );
}