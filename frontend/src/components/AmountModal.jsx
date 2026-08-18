import { useState } from 'react';
import confetti from 'canvas-confetti';
import { api, formatMoney } from '../lib/api.js';

export default function AmountModal({ mode, onClose, onSuccess }) {
  const [amount, setAmount] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  const isTopup = mode === 'topup';
  const endpoint = isTopup ? '/wallet/topup' : '/wallet/withdraw';
  const title = isTopup ? 'Add money' : 'Withdraw to bank';
  const note = isTopup ? 'From linked bank account' : 'To linked bank account';

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post(endpoint, { amount: Number(amount), note });
      setDone(true);
      if (isTopup) {
        confetti({ particleCount: 80, spread: 60, origin: { y: 0.6 }, colors: ['#00c9a7', '#0070ba'] });
      }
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
              <h3>{title}</h3>
              <button className="modal-close" onClick={onClose}>✕</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="field">
                <label>Amount</label>
                <input className="amount-input" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="$0.00" required autoFocus />
              </div>
              <p style={{ color: 'var(--text-dim)', fontSize: 12 }}>
                Simulated — no real bank is connected. This just moves the demo balance.
              </p>
              {error && <div className="error-text">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
                <button type="submit" className="btn" disabled={loading}>{loading ? 'Processing…' : title}</button>
              </div>
            </form>
          </>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <div className="success-check">✓</div>
            <h3 style={{ margin: '0 0 6px' }}>{isTopup ? 'Added' : 'Withdrew'} {formatMoney(Number(amount) * 100)}</h3>
            <button className="btn full" onClick={onClose} style={{ marginTop: 14 }}>Done</button>
          </div>
        )}
      </div>
    </div>
  );
}
