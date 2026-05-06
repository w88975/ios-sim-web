import type { PreflightResult } from '../hooks/useWebSocket.js';

interface Props {
  result: PreflightResult;
}

export default function PreflightCheck({ result }: Props) {
  const reasonMap: Record<string, { title: string; icon: string }> = {
    platform: { title: 'Not macOS', icon: '💻' },
    simctl: { title: 'Xcode Not Found', icon: '📦' },
    xcode: { title: 'Command-Line Tools Only', icon: '🔧' },
    coresim: { title: 'CoreSimulator Missing', icon: '⚙️' },
    simkit: { title: 'SimulatorKit Missing', icon: '🧩' },
    network: { title: 'Server Unreachable', icon: '🌐' },
  };

  const info = reasonMap[result.reason || ''] || { title: 'Check Failed', icon: '❌' };

  return (
    <div className="preflight-overlay">
      <div className="preflight-card">
        <h2>{info.icon} {info.title}</h2>
        <p>{result.message}</p>
        {result.hint && <p className="hint">{result.hint}</p>}
      </div>
    </div>
  );
}