import { useEffect, useState, useCallback } from 'react';
import { api, formatMoney } from '../lib/api.js';
import { useAuth } from '../hooks/useAuth.jsx';
import { useWalletSocket } from '../hooks/useWalletSocket.js';

import WalletCard from '../components/WalletCard.jsx';
import TransactionList from '../components/TransactionList.jsx';
import ToastStack from '../components/ToastStack.jsx';
import RequestsPanel from '../components/RequestsPanel.jsx';
import AnalyticsPanel from '../components/AnalyticsPanel.jsx';
import SendMoneyModal from '../components/SendMoneyModal.jsx';
import RequestMoneyModal from '../components/RequestMoneyModal.jsx';
import AmountModal from '../components/AmountModal.jsx';
import QRModal from '../components/QRModal.jsx';
import PinSetupModal from '../components/PinSetupModal.jsx';

const CARD_THEMES = ['midnight', 'sunset', 'ocean', 'forest'];
const CARD_BRANDS = ['visa', 'mastercard', 'flowlet'];

export default function Dashboard() {
  const { user, logout, updateUser } = useAuth();
  const [balanceCents, setBalanceCents] = useState(user.balanceCents);
  const [transactions, setTransactions] = useState([]);
  const [cards, setCards] = useState([]);
  const [requests, setRequests] = useState({ incoming: [], outgoing: [] });
  const [analytics, setAnalytics] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [theme, setTheme] = useState(() => localStorage.getItem('flowlet_theme') || 'light');

  const [activeModal, setActiveModal] = useState(null); // 'send' | 'request' | 'topup' | 'withdraw' | 'qr' | 'pin'

  const pushToast = useCallback((title, body) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, title, body }]);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const loadAll = useCallback(async () => {
    const [meRes, txRes, cardsRes, reqRes, statsRes] = await Promise.all([
      api.get('/wallet/me'),
      api.get('/wallet/transactions'),
      api.get('/cards'),
      api.get('/requests'),
      api.get('/analytics/spending')
    ]);
    setBalanceCents(meRes.data.balanceCents);
    updateUser({ balanceCents: meRes.data.balanceCents, hasPin: meRes.data.hasPin });
    setTransactions(txRes.data);
    setCards(cardsRes.data);
    setRequests(reqRes.data);
    setAnalytics(statsRes.data);
  }, [updateUser]);

  useEffect(() => { loadAll(); }, [loadAll]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('flowlet_theme', theme);
  }, [theme]);

  const { connected } = useWalletSocket({
    onReceived: (payload) => {
      setBalanceCents(payload.balanceCents);
      setTransactions((prev) => [payload.transaction, ...prev]);
      pushToast('💸 Money received!', `${payload.from} sent you ${formatMoney(payload.transaction.amount_cents)}`);
      loadAll();
    },
    onSent: (payload) => {
      setBalanceCents(payload.balanceCents);
      loadAll();
    },
    onUpdated: (payload) => {
      setBalanceCents(payload.balanceCents);
      loadAll();
    },
    onRequestIncoming: (payload) => {
      pushToast('🤝 New request', `${payload.from} requested ${formatMoney(payload.amountCents)}`);
      loadAll();
    },
    onRequestAccepted: (payload) => {
      pushToast('✅ Request accepted', `Your request for ${formatMoney(payload.amountCents)} was paid`);
      loadAll();
    },
    onRequestDeclined: () => {
      pushToast('Request declined', 'They declined your money request');
      loadAll();
    }
  });

  async function handleAddCard() {
    const theme_ = CARD_THEMES[Math.floor(Math.random() * CARD_THEMES.length)];
    const brand = CARD_BRANDS[Math.floor(Math.random() * CARD_BRANDS.length)];
    const label = prompt('Card label (e.g. "Everyday spending"):', 'Flowlet Card');
    if (label === null) return;
    const { data } = await api.post('/cards', { label, brand, theme: theme_ });
    setCards((prev) => [data, ...prev]);
  }

  async function handleDeleteCard(id) {
    await api.delete(`/cards/${id}`);
    setCards((prev) => prev.filter((c) => c.id !== id));
  }

  async function handleAcceptRequest(id) {
    try {
      await api.post(`/requests/${id}/accept`);
      loadAll();
    } catch (err) {
      pushToast('Could not accept', err.response?.data?.error || 'Something went wrong');
    }
  }

  async function handleDeclineRequest(id) {
    await api.post(`/requests/${id}/decline`);
    loadAll();
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand" style={{ fontSize: 18 }}>
          <span className="logo-mark">F</span> Flowlet
        </div>
        <div className="topbar-right">
          <span className="badge">{connected ? '🟢 live' : '🔴 connecting…'}</span>
          <button className="icon-btn" onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}>
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
          <div className="avatar" style={{ background: user.avatarColor }} title={user.fullName}>
            {user.fullName?.[0]?.toUpperCase()}
          </div>
          <button className="btn secondary small" onClick={logout}>Log out</button>
        </div>
      </header>

      <main className="dashboard">
        <div className="balance-hero">
          <div className="balance-label">Available balance</div>
          <div className="balance-amount">{formatMoney(balanceCents)}</div>
          <div className="balance-actions">
            <button className="btn secondary" onClick={() => setActiveModal('send')}>↗ Send</button>
            <button className="btn secondary" onClick={() => setActiveModal('request')}>↙ Request</button>
            <button className="btn secondary" onClick={() => setActiveModal('topup')}>+ Add money</button>
            <button className="btn secondary" onClick={() => setActiveModal('withdraw')}>Withdraw</button>
            <button className="btn secondary" onClick={() => setActiveModal('qr')}>▦ QR code</button>
          </div>
        </div>

        <div className="panel" style={{ marginBottom: 20 }}>
          <div className="panel-header">
            <h2>Your cards</h2>
            {!user.hasPin && (
              <button className="link-btn" onClick={() => setActiveModal('pin')}>Set a security PIN →</button>
            )}
          </div>
          <div className="cards-row">
            {cards.map((c) => <WalletCard key={c.id} card={c} onDelete={handleDeleteCard} />)}
            <button className="add-card-btn" onClick={handleAddCard}>
              <span style={{ fontSize: 22 }}>+</span> Add a card
            </button>
          </div>
        </div>

        <div className="dash-grid">
          <div className="panel">
            <div className="panel-header"><h2>Recent activity</h2></div>
            <TransactionList transactions={transactions} />
          </div>
          <AnalyticsPanel data={analytics} />
        </div>

        <RequestsPanel
          incoming={requests.incoming}
          outgoing={requests.outgoing}
          onAccept={handleAcceptRequest}
          onDecline={handleDeclineRequest}
        />
      </main>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />

      {activeModal === 'send' && (
        <SendMoneyModal balanceCents={balanceCents} onClose={() => setActiveModal(null)} onSuccess={loadAll} />
      )}
      {activeModal === 'request' && (
        <RequestMoneyModal onClose={() => setActiveModal(null)} onSuccess={loadAll} />
      )}
      {(activeModal === 'topup' || activeModal === 'withdraw') && (
        <AmountModal mode={activeModal} onClose={() => setActiveModal(null)} onSuccess={loadAll} />
      )}
      {activeModal === 'qr' && (
        <QRModal user={user} onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'pin' && (
        <PinSetupModal onClose={() => setActiveModal(null)} onSuccess={() => updateUser({ hasPin: true })} />
      )}
    </div>
  );
}
