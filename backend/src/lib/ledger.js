import { v4 as uuid } from 'uuid';
import { db } from '../db/index.js';

export class InsufficientFundsError extends Error {
  constructor() {
    super('Insufficient funds');
    this.status = 400;
  }
}

export class UserNotFoundError extends Error {
  constructor() {
    super('User not found');
    this.status = 404;
  }
}

/**
 * Moves money between two users atomically. All balance mutation goes
 * through this one function so there's a single place that guarantees
 * "money never appears or disappears" — every send debits the sender and
 * credits the recipient in the same SQLite transaction, so a crash
 * mid-transfer can't leave the books unbalanced.
 */
export function transferMoney({ fromUserId, toUserId, amountCents, note, category = 'general' }) {
  if (amountCents <= 0) throw new Error('Amount must be positive');

  const tx = db.transaction(() => {
    const sender = db.prepare('SELECT * FROM users WHERE id = ?').get(fromUserId);
    const recipient = db.prepare('SELECT * FROM users WHERE id = ?').get(toUserId);
    if (!sender || !recipient) throw new UserNotFoundError();
    if (sender.balance_cents < amountCents) throw new InsufficientFundsError();

    const transferId = uuid();
    const now = Date.now();

    db.prepare('UPDATE users SET balance_cents = balance_cents - ? WHERE id = ?')
      .run(amountCents, fromUserId);
    db.prepare('UPDATE users SET balance_cents = balance_cents + ? WHERE id = ?')
      .run(amountCents, toUserId);

    const sendTxId = uuid();
    const receiveTxId = uuid();

    db.prepare(`
      INSERT INTO transactions (id, transfer_id, user_id, counterparty_id, counterparty_name, type, category, amount_cents, note, created_at)
      VALUES (?, ?, ?, ?, ?, 'send', ?, ?, ?, ?)
    `).run(sendTxId, transferId, fromUserId, toUserId, recipient.full_name, category, -amountCents, note || null, now);

    db.prepare(`
      INSERT INTO transactions (id, transfer_id, user_id, counterparty_id, counterparty_name, type, category, amount_cents, note, created_at)
      VALUES (?, ?, ?, ?, ?, 'receive', ?, ?, ?, ?)
    `).run(receiveTxId, transferId, toUserId, fromUserId, sender.full_name, category, amountCents, note || null, now);

    return {
      transferId,
      senderBalance: sender.balance_cents - amountCents,
      recipientBalance: recipient.balance_cents + amountCents,
      senderTx: getTransaction(sendTxId),
      recipientTx: getTransaction(receiveTxId),
    };
  });

  return tx();
}

export function topUp({ userId, amountCents, note = 'Added from bank' }) {
  if (amountCents <= 0) throw new Error('Amount must be positive');
  const tx = db.transaction(() => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) throw new UserNotFoundError();

    db.prepare('UPDATE users SET balance_cents = balance_cents + ? WHERE id = ?').run(amountCents, userId);

    const id = uuid();
    const now = Date.now();
    db.prepare(`
      INSERT INTO transactions (id, transfer_id, user_id, type, category, amount_cents, note, created_at)
      VALUES (?, ?, ?, 'topup', 'topup', ?, ?, ?)
    `).run(id, uuid(), userId, amountCents, note, now);

    return { balance: user.balance_cents + amountCents, tx: getTransaction(id) };
  });
  return tx();
}

export function withdraw({ userId, amountCents, note = 'Withdrawn to bank' }) {
  if (amountCents <= 0) throw new Error('Amount must be positive');
  const tx = db.transaction(() => {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!user) throw new UserNotFoundError();
    if (user.balance_cents < amountCents) throw new InsufficientFundsError();

    db.prepare('UPDATE users SET balance_cents = balance_cents - ? WHERE id = ?').run(amountCents, userId);

    const id = uuid();
    const now = Date.now();
    db.prepare(`
      INSERT INTO transactions (id, transfer_id, user_id, type, category, amount_cents, note, created_at)
      VALUES (?, ?, ?, 'withdraw', 'withdraw', ?, ?, ?)
    `).run(id, uuid(), userId, -amountCents, note, now);

    return { balance: user.balance_cents - amountCents, tx: getTransaction(id) };
  });
  return tx();
}

export function getTransaction(id) {
  return db.prepare('SELECT * FROM transactions WHERE id = ?').get(id);
}
