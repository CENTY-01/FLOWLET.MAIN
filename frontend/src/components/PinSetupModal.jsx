import { useState } from 'react';
import { api } from '../lib/api.js';

export default function PinSetupModal({ onClose, onSuccess }) {
  const [pin, setPin] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (pin.length < 4) return setError('PIN must be at least 4 digits');
    if (pin !== confirm) return setError("PINs don't match");

    setLoading(true);
    try {
      await api.post('/wallet/pin', { pin });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3>Set a security PIN</h3>
          <button className="modal-close" onClick={onClose}>✕</button>
        </div>
        <p style={{ color: 'var(--text-dim)', fontSize: 13 }}>
          You'll be asked for this PIN on sends of $200 or more.
        </p>
        <form onSubmit={handleSubmit}>
          <div className="field">
            <label>New PIN (4-6 digits)</label>
            <input
              className="amount-input"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              autoFocus
            />
          </div>
          <div className="field">
            <label>Confirm PIN</label>
            <input
              className="amount-input"
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          {error && <div className="error-text">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="btn secondary" onClick={onClose}>Skip for now</button>
            <button type="submit" className="btn" disabled={loading}>{loading ? 'Saving…' : 'Save PIN'}</button>
          </div>
        </form>
      </div>
    </div>
  );
}
