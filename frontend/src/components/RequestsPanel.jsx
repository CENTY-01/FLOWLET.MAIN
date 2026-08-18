import { useState } from 'react';
import { formatMoney } from '../lib/api.js';

export default function RequestsPanel({ incoming, outgoing, onAccept, onDecline }) {
  const [tab, setTab] = useState('incoming');
  const list = tab === 'incoming' ? incoming : outgoing;
  const pendingIncoming = incoming.filter((r) => r.status === 'pending');

  return (
    <div className="panel">
      <div className="panel-header">
        <h2>Money requests {pendingIncoming.length > 0 && <span className="badge">{pendingIncoming.length} pending</span>}</h2>
      </div>
      <div className="tabs">
        <button className={`tab-btn ${tab === 'incoming' ? 'active' : ''}`} onClick={() => setTab('incoming')}>Requested from you</button>
        <button className={`tab-btn ${tab === 'outgoing' ? 'active' : ''}`} onClick={() => setTab('outgoing')}>You requested</button>
      </div>

      {list.length === 0 && <div className="empty-state">Nothing here yet.</div>}

      {list.map((r) => (
        <div className="request-row" key={r.id}>
          <div className="request-info">
            <div style={{ fontWeight: 600, fontSize: 14 }}>
              {tab === 'incoming' ? r.requester_name : r.payer_name}
            </div>
            <div style={{ fontSize: 12, color: 'var(--text-dim)' }}>{r.note || 'No note'}</div>
          </div>
          <div className="request-amount">{formatMoney(r.amount_cents)}</div>
          {tab === 'incoming' && r.status === 'pending' ? (
            <div className="request-actions">
              <button className="btn small" onClick={() => onAccept(r.id)}>Pay</button>
              <button className="btn secondary small" onClick={() => onDecline(r.id)}>Decline</button>
            </div>
          ) : (
            <span className="badge">{r.status}</span>
          )}
        </div>
      ))}
    </div>
  );
}
