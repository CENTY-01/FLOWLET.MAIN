import { useState } from 'react';

const BRAND_LABEL = { visa: 'VISA', mastercard: 'Mastercard', flowlet: 'Flowlet' };

export default function WalletCard({ card, onDelete }) {
  const [flipped, setFlipped] = useState(false);

  return (
    <div className="card-scene">
      <div className={`wallet-card ${flipped ? 'flipped' : ''}`} onClick={() => setFlipped((f) => !f)}>
        <div className={`card-face theme-${card.theme}`}>
          <div className="card-top">
            <div className="card-chip" />
            <span className="card-brand">{BRAND_LABEL[card.brand] || card.brand}</span>
          </div>
          <div>
            <div className="card-number">•••• •••• •••• {card.last_four}</div>
          </div>
          <div className="card-bottom">
            <div>
              <div className="card-label">{card.label}</div>
              <div>{String(card.expiry_month).padStart(2, '0')}/{String(card.expiry_year).slice(-2)}</div>
            </div>
          </div>
        </div>

        <div className={`card-face back theme-${card.theme}`}>
          <div className="card-magstripe" />
          <div className="card-cvv-strip">{Math.floor(100 + Math.random() * 900)}</div>
          <div style={{ marginTop: 'auto', padding: '0 4px' }}>
            <button
              className="btn danger small full"
              onClick={(e) => { e.stopPropagation(); onDelete(card.id); }}
            >
              Remove card
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
