import { useState } from 'react';
import confetti from 'canvas-confetti';
import { api, formatMoney } from '../lib/api.js';

const CATEGORIES = ['general', 'food', 'shopping', 'transport', 'bills'];

export default function SendMoneyModal({ onClose, onSuccess, balanceCents }) {
  const [step, setStep] = useState('form'); // form | pin | success
  const [toUsername, setToUsername] = useState('');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [category, setCategory] = useState('general');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);

  async function submitSend(withPin = '') {
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/wallet/send', {
        toUsername, amount: Number(amount), note, category, pin: withPin || undefined
      });
      setResult(data);
      setStep('success');
      fireConfetti();
      onSuccess?.(data);
    } catch (err) {
      if (err.response?.status === 428 && err.response.data?.pinRequired) {
        setStep('pin');
      } else {
        setError(err.response?.data?.error || 'Something went wrong');
      }
    } finally {
      setLoading(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    const amt = Number(amount);
    if (!toUsername || !amt || amt <= 0) return;
    if (amt * 100 > balanceCents) {
      setError("You don't have enough balance for this");
      return;
    }
    submitSend();
  }

  function handlePinSubmit(e) {
    e.preventDefault();
    if (pin.length < 4) return;
    submitSend(pin);
  }

  function fireConfetti() {
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#0070ba', '#00c9a7', '#003087']
    });
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        {step === 'form' && (
          <>
            <div className="modal-header">
              <h3>Send money</h3>
              <button className="modal-close" onClick={onClose}>✕</button>
            </div>
            <form onSubmit={handleFormSubmit}>
              <div className="field">
                <label>To (username)</label>
                <input value={toUsername} onChange={(e) => setToUsername(e.target.value.toLowerCase())} placeholder="e.g. bob" required autoFocus />
              </div>
              <div className="field">
                <label>Amount</label>
                <input className="amount-input" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="$0.00" required />
              </div>
              <div className="field">
                <label>Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c[0].toUpperCase() + c.slice(1)}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Note (optional)</label>
                <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="What's this for?" />
              </div>
              {error && <div className="error-text">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
                <button type="submit" className="btn" disabled={loading}>{loading ? 'Sending…' : 'Send'}</button>
              </div>
            </form>
          </>
        )}

        {step === 'pin' && (
          <>
            <div className="modal-header">
              <h3>Enter your PIN</h3>
              <button className="modal-close" onClick={onClose}>✕</button>
            </div>
            <p style={{ color: 'var(--text-dim)', fontSize: 13 }}>
              Sends of {formatMoney(Number(amount) * 100)} or more need your PIN for security.
            </p>
            <form onSubmit={handlePinSubmit}>
              <div className="field">
                <input
                  className="amount-input"
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="••••"
                  autoFocus
                />
              </div>
              {error && <div className="error-text">{error}</div>}
              <div className="modal-actions">
                <button type="button" className="btn secondary" onClick={() => setStep('form')}>Back</button>
                <button type="submit" className="btn" disabled={loading || pin.length < 4}>{loading ? 'Verifying…' : 'Confirm'}</button>
              </div>
            </form>
          </>
        )}

        {step === 'success' && (
          <div style={{ textAlign: 'center' }}>
            <div className="success-check">✓</div>
            <h3 style={{ margin: '0 0 6px' }}>Sent {formatMoney(Number(amount) * 100)}</h3>
            <p style={{ color: 'var(--text-dim)', fontSize: 14, marginBottom: 20 }}>to @{toUsername}</p>
            <button className="btn full" onClick={onClose}>Done</button>
          </div>
        )}
      </div>
    </div>
  );
}
