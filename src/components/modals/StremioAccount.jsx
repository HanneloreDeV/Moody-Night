import { useState } from 'react';
import styles from './StremioAccount.module.css';
import panel from '../ui/panel.module.css';
import Button from '../ui/Button.jsx';
import { cx } from '../../lib/cx.js';

export default function StremioAccount({ stremio, savedCount = 0 }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const { session, busy, error, onLogin, onLogout, onSync } = stremio || {};

  async function submit(event) {
    event.preventDefault();
    if (!email.trim() || !password) return;
    await onLogin(email.trim(), password);
    setPassword('');
  }

  if (!session) {
    return (
      <section className={panel['panel-section']}>
        <div className={panel['picker-heading']}>
          <b>Stremio account</b>
          <span>Optional</span>
        </div>
        <p className={panel['panel-copy']}>
          Sign in to use your Stremio library and watch history. The login goes only to Stremio.
        </p>
        <form className={styles['stremio-form']} onSubmit={submit}>
          <input
            className={styles['text-input']}
            type="email"
            name="email"
            autoComplete="email"
            placeholder="Stremio email"
            aria-label="Stremio email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            disabled={busy}
          />
          <input
            className={styles['text-input']}
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Password"
            aria-label="Stremio password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            disabled={busy}
          />
          <Button type="submit" size="small" disabled={busy || !email.trim() || !password}>
            {busy ? 'Signing in…' : 'Sign in to Stremio'}
          </Button>
        </form>
        {error && <p className={styles['stremio-error']} role="alert">{error}</p>}
      </section>
    );
  }

  return (
    <section className={panel['panel-section']}>
      <div className={panel['picker-heading']}>
        <b>Stremio account</b>
        <span>Connected</span>
      </div>
      {session.email && (
        <p className={cx(panel['panel-copy'], styles['stremio-account-line'])}>
          Signed in as {session.email}.
        </p>
      )}
      <p className={panel['panel-copy']}>
        {savedCount} saved · {session.watchedCount} watched.
      </p>
      <p className={panel['panel-copy']}>
        We use your Stremio watches, likes and saves to personalise this library for you.
      </p>
      {error && <p className={styles['stremio-error']} role="alert">{error}</p>}
      <div className={panel['panel-actions']}>
        <Button variant="glass-dark" size="small" disabled={busy} onClick={onSync}>
          {busy ? 'Syncing…' : 'Sync now'}
        </Button>
        <Button variant="danger-ghost" size="small" disabled={busy} onClick={onLogout}>
          Sign out
        </Button>
      </div>
    </section>
  );
}
