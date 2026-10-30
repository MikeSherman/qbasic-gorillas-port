import { useState } from 'react';
import { GorillaCanvas } from './render/GorillaCanvas.tsx';

export function App() {
  const [seed, setSeed] = useState(2024);
  const [seedInput, setSeedInput] = useState('2024');

  return (
    <div style={{ maxWidth: 820, margin: '24px auto', padding: 16, fontFamily: 'monospace', color: '#ddd', background: '#111' }}>
      <h1 style={{ fontSize: 20 }}>Gorillas — pixel-perfect port (prototype)</h1>
      <p style={{ color: '#888', fontSize: 13 }}>
        Deterministic clean-room reimplementation of QBasic GORILLA.BAS (1991). Same seed =&gt; same scene.
      </p>
      <div style={{ margin: '8px 0', display: 'flex', gap: 8, alignItems: 'center' }}>
        <label>
          seed{' '}
          <input value={seedInput} onChange={(e) => setSeedInput(e.target.value)} style={{ width: 96 }} />
        </label>
        <button onClick={() => { const n = Number(seedInput); if (Number.isFinite(n)) setSeed(n); }}>New scene</button>
      </div>
      <GorillaCanvas seed={seed} />
    </div>
  );
}


