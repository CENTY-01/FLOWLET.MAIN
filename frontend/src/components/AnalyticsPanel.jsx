import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, LineChart, Line, XAxis } from 'recharts';
import { formatMoney } from '../lib/api.js';

const COLORS = ['#0070ba', '#00c9a7', '#f5a623', '#e0245e', '#7c6cff', '#059669'];

export default function AnalyticsPanel({ data }) {
  if (!data) return null;

  const pieData = data.byCategory.map((c) => ({ name: c.category, value: c.total_cents }));

  return (
    <div className="panel">
      <div className="panel-header"><h2>Spending overview</h2></div>

      <div className="analytics-summary">
        <div className="summary-stat credit">
          <div className="value">{formatMoney(data.totalIncomeCents)}</div>
          <div className="label">Total in</div>
        </div>
        <div className="summary-stat debit">
          <div className="value">{formatMoney(data.totalOutflowCents)}</div>
          <div className="label">Total out</div>
        </div>
      </div>

      {pieData.length > 0 ? (
        <div style={{ height: 180, display: 'flex', alignItems: 'center' }}>
          <ResponsiveContainer width="55%" height="100%">
            <PieChart>
              <Pie data={pieData} dataKey="value" innerRadius={40} outerRadius={70} paddingAngle={3}>
                {pieData.map((entry, i) => <Cell key={entry.name} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip formatter={(v) => formatMoney(v)} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ flex: 1, fontSize: 12 }}>
            {pieData.map((entry, i) => (
              <div key={entry.name} style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                <span style={{ width: 9, height: 9, borderRadius: 3, background: COLORS[i % COLORS.length], display: 'inline-block' }} />
                <span style={{ textTransform: 'capitalize', flex: 1 }}>{entry.name}</span>
                <span style={{ color: 'var(--text-dim)' }}>{formatMoney(entry.value)}</span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="empty-state">No spending yet — send some money to see a breakdown.</div>
      )}

      {data.dailyNet.length > 1 && (
        <div style={{ height: 70, marginTop: 10 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data.dailyNet}>
              <XAxis dataKey="day" hide />
              <Line type="monotone" dataKey="netCents" stroke="#0070ba" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
