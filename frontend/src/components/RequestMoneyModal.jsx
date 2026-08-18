import { useState } from 'react';
import { api } from '../lib/api.js';

export default function RequestMoneyModal({ onClose, onSuccess }) {
  const [fromUsername, setFromUsername] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/requests', { fromUsername, amount: Number(amount), note });
      setDone(true);
      onSuccess?.(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {!done ? (
          <>
            <div className="modal-header">
              <h3>Request money</h3>
              <button className="modal-close" onClick={onClose}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="field">
                <label>From (username)</label>
                <input value={fromUsername} onChange={(e) => setFromUsername(e.target.value.toLowerCase())} placeholder="e.g. bob" required autoFocus />
              </div>
              <div className="field">
                <label>Amount</label>
                <input className="amount-input" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="$0.00" required />
              </div>
              <div className="field">
                <label>Note (optional)</label>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What's this for?" />
              </div>
              {error && <div className="error-text">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
                <button type="submit" className="btn" disabled={loading}>{loading ? 'Sending…' : 'Request'}</button>
              </div>
            </form>
          </>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <div className="success-check">✓</div>
            <h3 style={{ margin: '0 0 6px' }}>Request sent</h3>
            <p style={{ color: 'var(--text-dim)', fontSize: 14, marginBottom: 20 }}>@{fromUsername} will be notified</p>
            <button className="btn full" onClick={onClose}>Done</button>
          </div>
        )}
      </div>
    </div>
  );
}
