import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.jsx';

export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [emailOrUsername, setEou] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(emailOrUsername, password);
      nav('/');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-shell">
      <form className="auth-card" onSubmit={handleSubmit}>
        <div className="brand"><span className="logo-mark">F</span> Flowlet</div>
        <p className="auth-sub">Send money, get paid, all in one place.</p>

        <div className="field">
          <label>Email or username</label>
          <input type="text" value={emailOrUsername} onChange={(e) => setEou(e.target.value)} required autoFocus />
        </div>
        <div className="field">
          <label>Password</label>
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </div>

        {error && <div className="error-text">{error}</div>}

        <button className="btn full" type="submit" disabled={loading}>
          {loading ? 'Signing in…' : 'Log in'}
        </button>

        <p className="auth-footer">
          New to Flowlet? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </div>
  );
}
