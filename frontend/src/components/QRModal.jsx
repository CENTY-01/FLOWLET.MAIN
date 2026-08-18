import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';

export default function QRModal({ user, onClose }) {
  const canvasRef = useRef(null);
  const [amount, setAmount] = useState('');

  useEffect(() => {
    const payload = JSON.stringify({
      app: 'flowlet',
      username: user.username,
      amount: amount ? Number(amount) : undefined
    });
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, payload, {
        width: 220,
        margin: 1,
        color: { dark: '#003087', light: '#ffffff' }
      });
    }
  }, [amount, user.username]);

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Get paid</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <div className="qr-wrap">
          <canvas ref={canvasRef} />
          <div className="handle-pill">@{user.username}</div>
          <div className="field" style={{ width: '100%' }}>
            <label>Request a specific amount (optional)</label>
            <input type="number" step="0.01" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Any amount" />
          </div>
          <p style={{ color: 'var(--text-dim)', fontSize: 12, textAlign: 'center' }}>
            Anyone with the Flowlet app can scan this to send you money instantly.
          </p>
        </div>
      </div>
    </div>
  );
}
