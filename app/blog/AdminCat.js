"use client";

import { useState } from 'react';
import styles from '../../styles/blog.module.css';

const cat = String.raw` /\_/\
( o.o )
 > ^ <`;

export default function AdminCat({ isAdmin, onAuthenticated, onSignOut }) {
  const [isOpen, setIsOpen] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [error, setError] = useState('');

  async function checkPassword(event) {
    event.preventDefault();
    if (isChecking) return;
    const form = event.currentTarget;
    const input = form.elements.namedItem('password');
    setIsChecking(true);
    setError('');

    try {
      const response = await fetch('/api/blog-auth/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        cache: 'no-store',
        body: JSON.stringify({ password: input.value }),
      });
      input.value = '';
      if (response.ok) {
        onAuthenticated();
        setIsOpen(false);
      } else {
        setError(response.status === 401 ? 'Incorrect password.' : 'Please try again later.');
      }
    } catch {
      input.value = '';
      setError('Unable to connect. Please try again.');
    } finally {
      setIsChecking(false);
    }
  }

  return (
    <>
      <div className={styles.admin}>
        {isOpen && (
          <form id="admin-password" className={styles.passwordForm} onSubmit={checkPassword}>
            <input
              className={styles.password}
              type="password"
              name="password"
              aria-label="Admin password"
              aria-describedby={error ? 'admin-error' : undefined}
              placeholder="Password"
              autoComplete="off"
              spellCheck={false}
              disabled={isChecking}
              required
              maxLength={256}
              autoFocus
            />
            <button className={styles.submit} type="submit" disabled={isChecking}>
              {isChecking ? 'Checking…' : 'Enter'}
            </button>
            {error && <p id="admin-error" className={styles.error} role="alert">{error}</p>}
          </form>
        )}
        <button
          className={styles.cat}
          type="button"
          aria-label={isAdmin ? 'Sign out of admin mode' : isOpen ? 'Close admin password field' : 'Open admin password field'}
          title={isAdmin ? 'Sign out' : undefined}
          aria-expanded={isOpen}
          aria-controls={isOpen ? 'admin-password' : undefined}
          onClick={() => { if (isAdmin) onSignOut(); else setIsOpen(!isOpen); setError(''); }}
        >
          <pre aria-hidden="true">{cat}</pre>
        </button>
      </div>
    </>
  );
}
