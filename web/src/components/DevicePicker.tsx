import type { Device } from '../hooks/useWebSocket.js';

interface Props {
  devices: Device[];
  selectedDevice: Device | null;
  onBoot: (udid: string) => void;
  onShutdown: (udid: string) => void;
  onSelect: (device: Device) => void;
}

export default function DevicePicker({ devices, selectedDevice, onBoot, onShutdown, onSelect }: Props) {
  // Group devices by runtime
  const grouped: Record<string, Device[]> = {};
  for (const d of devices) {
    if (!d.isAvailable) continue;
    const key = d.runtime?.name || 'Unknown';
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(d);
  }

  return (
    <div className="sidebar">
      <div className="sidebar-section">
        <h3>Devices</h3>
        <ul className="device-list">
          {Object.entries(grouped).map(([runtime, devs]) => (
            <li key={runtime}>
              <div style={{ fontSize: '12px', color: '#888', padding: '4px 0' }}>{runtime}</div>
              {devs.map(d => (
                <div
                  key={d.udid}
                  className={`device-item ${selectedDevice?.udid === d.udid ? 'active' : ''} ${d.state === 'Booted' ? 'booted' : ''}`}
                  onClick={() => onSelect(d)}
                >
                  <span className="device-name">{d.name}</span>
                  <span className={`device-status ${d.state === 'Booted' ? 'booted' : 'shutdown'}`}>
                    {d.state}
                  </span>
                  {d.state !== 'Booted' && (
                    <button
                      className="toolbar-btn primary"
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                      onClick={(e) => { e.stopPropagation(); onBoot(d.udid); }}
                    >
                      Boot
                    </button>
                  )}
                  {d.state === 'Booted' && (
                    <button
                      className="toolbar-btn danger"
                      style={{ fontSize: '11px', padding: '3px 8px' }}
                      onClick={(e) => { e.stopPropagation(); onShutdown(d.udid); }}
                    >
                      Shut Down
                    </button>
                  )}
                </div>
              ))}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}