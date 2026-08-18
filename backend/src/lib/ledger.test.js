import test from 'node:test';
import assert from 'node:assert';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
process.env.DB_PATH = path.join(__dirname, '../../data/test.db');
if (fs.existsSync(process.env.DB_PATH)) fs.unlinkSync(process.env.DB_PATH);

const { db, initSchema } = await import('../db/index.js');
initSchema();

const { transferMoney, topUp, withdraw, InsufficientFundsError } = await import('./ledger.js');
const { v4: uuid } = await import('uuid');

function makeUser(balanceCents = 10000) {
  const id = uuid();
  db.prepare(`
    INSERT INTO users (id, username, email, password_hash, full_name, avatar_color, balance_cents, created_at)
    VALUES (?, ?, ?, 'x', ?, '#000', ?, ?)
  `).run(id, id.slice(0, 8), `${id}@test.com`, id, balanceCents, Date.now());
  return id;
}

test('transferMoney debits sender and credits recipient by the same amount', () => {
  const alice = makeUser(10000); // $100.00
  const bob = makeUser(0);

  const result = transferMoney({ fromUserId: alice, toUserId: bob, amountCents: 2500, note: 'lunch' });

  assert.strictEqual(result.senderBalance, 7500);
  assert.strictEqual(result.recipientBalance, 2500);

  const aliceRow = db.prepare('SELECT balance_cents FROM users WHERE id = ?').get(alice);
  const bobRow = db.prepare('SELECT balance_cents FROM users WHERE id = ?').get(bob);
  assert.strictEqual(aliceRow.balance_cents, 7500);
  assert.strictEqual(bobRow.balance_cents, 2500);
});

test('transferMoney creates a matched pair of transactions sharing a transfer_id', () => {
  const alice = makeUser(10000);
  const bob = makeUser(0);

  const result = transferMoney({ fromUserId: alice, toUserId: bob, amountCents: 1000 });

  assert.strictEqual(result.senderTx.transfer_id, result.recipientTx.transfer_id);
  assert.strictEqual(result.senderTx.amount_cents, -1000);
  assert.strictEqual(result.recipientTx.amount_cents, 1000);
  assert.strictEqual(result.senderTx.type, 'send');
  assert.strictEqual(result.recipientTx.type, 'receive');
});

test('transferMoney rejects sends that exceed the sender balance', () => {
  const alice = makeUser(500); // $5.00
  const bob = makeUser(0);

  assert.throws(
    () => transferMoney({ fromUserId: alice, toUserId: bob, amountCents: 1000 }),
    InsufficientFundsError
  );

  // Balances must be unchanged after a rejected transfer
  const aliceRow = db.prepare('SELECT balance_cents FROM users WHERE id = ?').get(alice);
  assert.strictEqual(aliceRow.balance_cents, 500);
});

test('topUp increases balance and records a transaction', () => {
  const alice = makeUser(0);
  const result = topUp({ userId: alice, amountCents: 5000 });
  assert.strictEqual(result.balance, 5000);
  assert.strictEqual(result.tx.type, 'topup');
});

test('withdraw decreases balance and rejects overdrafts', () => {
  const alice = makeUser(3000);
  const result = withdraw({ userId: alice, amountCents: 1000 });
  assert.strictEqual(result.balance, 2000);

  assert.throws(
    () => withdraw({ userId: alice, amountCents: 999999 }),
    InsufficientFundsError
  );
});

test('concurrent-style sequential transfers never let balance go negative', () => {
  const alice = makeUser(1000);
  const bob = makeUser(0);

  transferMoney({ fromUserId: alice, toUserId: bob, amountCents: 600 });
  assert.throws(
    () => transferMoney({ fromUserId: alice, toUserId: bob, amountCents: 600 }),
    InsufficientFundsError
  );

  const aliceRow = db.prepare('SELECT balance_cents FROM users WHERE id = ?').get(alice);
  assert.strictEqual(aliceRow.balance_cents, 400); // only the first transfer succeeded
});

test.after(() => {
  db.close();
  if (fs.existsSync(process.env.DB_PATH)) fs.unlinkSync(process.env.DB_PATH);
});
