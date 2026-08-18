import { formatMoney } from '../lib/api.js';

const CATEGORY_ICON = {
  food: '🍔', request: '🤝', topup: '🏦', withdraw: '🏧',
  general: '💸', welcome: '🎉', shopping: '🛍️', transport: '🚕', bills: '🧾'
};

function timeAgo(ts) {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export default function TransactionList({ transactions }) {
  if (!transactions.length) {
    return <div className="empty-state">No transactions yet. Send or receive money to see it here.</div>;
  }

  return (
    <div className="tx-list">
      {transactions.map((tx) => {
        const isCredit = tx.amount_cents > 0;
        const icon = CATEGORY_ICON[tx.category] || '💸';
        const title = tx.type === 'topup' ? 'Added money'
          : tx.type === 'withdraw' ? 'Withdrew to bank'
          : tx.counterparty_name || 'Transaction';

        return (
          <div className="tx-row" key={tx.id}>
            <div className={`tx-icon ${isCredit ? 'credit' : 'debit'}`}>{icon}</div>
            <div className="tx-info">
              <div className="tx-name">{title}</div>
              <div className="tx-meta">{tx.note ? `${tx.note} · ` : ''}{timeAgo(tx.created_at)}</div>
            </div>
            <div className={`tx-amount ${isCredit ? 'credit' : 'debit'}`}>
              {isCredit ? '+' : ''}{formatMoney(tx.amount_cents)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
