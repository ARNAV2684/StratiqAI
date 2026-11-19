'use client';

import { useState } from 'react';
import { PASSWORD_RULES } from '@/lib/auth/password';
import { hint, input, label } from './styles';

/**
 * The two password boxes with the rules shown as a live checklist (S3.2.3). The server checks the
 * same rules again: this list only saves the person a round trip.
 */
export function PasswordFields() {
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const mismatch = confirm.length > 0 && confirm !== password;
  return (
    <div className="space-y-4">
      <div>
        <label htmlFor="password" className={label}>
          New password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={10}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          aria-describedby="password-rules"
          className={`mt-1 ${input}`}
        />
        <ul id="password-rules" className="mt-2 space-y-1 text-xs" aria-label="Password rules">
          {PASSWORD_RULES.map((rule) => {
            const met = rule.test(password);
            return (
              <li
                key={rule.id}
                data-met={met}
                className={met ? 'text-emerald-700' : 'text-[var(--sq-color-text-muted)]'}
              >
                <span aria-hidden="true">{met ? '✓' : '○'}</span> {rule.label}
                <span className="sr-only">{met ? ' (met)' : ' (not met yet)'}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div>
        <label htmlFor="confirm" className={label}>
          Type it again
        </label>
        <input
          id="confirm"
          name="confirm"
          type="password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          aria-invalid={mismatch}
          className={`mt-1 ${input}`}
        />
        {mismatch ? <p className={`${hint} text-red-700`}>The two passwords don&apos;t match yet.</p> : null}
      </div>
    </div>
  );
}
