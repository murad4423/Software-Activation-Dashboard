import React, { useState } from 'react';
import { sendPasswordResetEmail, signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from './firebase';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState('');

  async function forgot() {
    setError('');
    setInfo('');
    if (!email.trim()) { setError('Type your email above first, then press "Forgot password?".'); return; }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfo(`If ${email.trim()} is the admin account, a link to set a new password is on its way. Check the inbox (and spam).`);
    } catch {
      setError('Could not send the email. Check the address and the internet, then try again.');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (err) {
      const code = err?.code || '';
      setError(code === 'auth/too-many-requests' ? 'Too many tries. Wait a few minutes, or use "Forgot password?".'
        : code === 'auth/network-request-failed' ? 'No internet connection. Check it and try again.'
        : 'Sign-in failed. Check the email and password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={handleSubmit}>
        <div className="login-brand">
          <span className="brand-mark">SM</span>
          <div>
            <h1>SmartMed License Admin</h1>
            <span className="muted small">Licences, activations and updates</span>
          </div>
        </div>
        <label>
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </label>
        <label>
          Password
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
        </label>
        {error && <div className="error">{error}</div>}
        {info && <div className="usg-info">{info}</div>}
        <button type="submit" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <button type="button" className="link-btn" onClick={forgot}>Forgot password?</button>
      </form>
    </div>
  );
}
