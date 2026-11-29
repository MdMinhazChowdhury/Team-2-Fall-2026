import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { request, type Account } from '../api/client';
import { Field } from '../components/Dialog';

export function Settings({
  account,
  changed,
  signedOut,
  confirm,
}: {
  account: Account;
  changed: () => void;
  signedOut: () => void;
  confirm: (message: string, action: () => Promise<void>) => void;
}) {
  const [zone, setZone] = useState(account.timezone);
  const [email, setEmail] = useState(account.email_reminders);
  const [current, setCurrent] = useState('');
  const [password, setPassword] = useState('');
  const [deletion, setDeletion] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const sessions = useQuery({
    queryKey: ['sessions'],
    queryFn: () =>
      request<
        {
          id: string;
          current: boolean;
          user_agent: string;
          created_at: string;
        }[]
      >('/me/sessions'),
  });
  async function act(path: string, method: string, data?: unknown) {
    setPending(true);
    setMessage('');
    try {
      const result = await request<{ message?: string }>(path, method, data);
      setMessage(result.message || 'Settings saved');
      setCurrent('');
      setPassword('');
      changed();
      await sessions.refetch();
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="settings-grid">
      <div className="panel">
        <h2>Preferences</h2>
        <p>{account.email}</p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act('/me', 'PATCH', { timezone: zone, email_reminders: email });
          }}
        >
          <fieldset disabled={pending}>
            <Field label="Timezone (IANA name)">
              <input
                value={zone}
                onChange={(e) => setZone(e.target.value)}
                required
                list="timezones"
              />
              <datalist id="timezones">
                {[
                  'UTC',
                  'America/New_York',
                  'America/Chicago',
                  'America/Los_Angeles',
                  'Europe/London',
                  'Asia/Tokyo',
                ].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </datalist>
            </Field>
            <label>
              <input
                type="checkbox"
                checked={email}
                onChange={(e) => setEmail(e.target.checked)}
              />{' '}
              Allow email reminders
            </label>
            <button className="primary">Save preferences</button>
          </fieldset>
        </form>
      </div>
      <div className="panel">
        <h2>Change password</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            act('/me/password', 'POST', {
              current_password: current,
              new_password: password,
            });
          }}
        >
          <fieldset disabled={pending}>
            <Field label="Current password">
              <input
                type="password"
                autoComplete="current-password"
                value={current}
                onChange={(e) => setCurrent(e.target.value)}
                required
                maxLength={128}
              />
            </Field>
            <Field label="New password">
              <input
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={12}
                maxLength={128}
              />
            </Field>
            <button>Change password and revoke other sessions</button>
          </fieldset>
        </form>
      </div>
      <div className="panel">
        <h2>Active sessions</h2>
        <button
          disabled={pending}
          onClick={() =>
            confirm('Revoke every session, including this one?', async () => {
              await request('/me/sessions', 'DELETE');
              signedOut();
            })
          }
        >
          Revoke all sessions
        </button>
        {sessions.error && <p role="alert">{sessions.error.message}</p>}
        {sessions.data?.map((session) => (
          <div className="session-row" key={session.id}>
            <p>
              {session.current ? 'This session' : 'Other session'}
              <br />
              <small>{session.user_agent || 'Unknown browser'}</small>
            </p>
            <button
              disabled={pending}
              onClick={() =>
                confirm('Revoke this session?', async () => {
                  await request(`/me/sessions/${session.id}`, 'DELETE');
                  if (session.current) signedOut();
                  else {
                    changed();
                    await sessions.refetch();
                  }
                })
              }
            >
              Revoke
            </button>
          </div>
        ))}
      </div>
      <div className="panel danger-zone">
        <h2>Delete account</h2>
        <p>
          This permanently removes your account, lists, tasks, and private
          records.
        </p>
        <Field label="Confirm current password">
          <input
            type="password"
            autoComplete="current-password"
            value={deletion}
            onChange={(e) => setDeletion(e.target.value)}
            maxLength={128}
          />
        </Field>
        <button
          className="danger"
          disabled={!deletion || pending}
          onClick={() =>
            confirm(
              'Permanently delete your account and all its data? This cannot be undone.',
              async () => {
                await request('/me', 'DELETE', {
                  current_password: deletion,
                  confirmed: true,
                });
                signedOut();
              },
            )
          }
        >
          Delete my account
        </button>
      </div>
      {message && (
        <p role="status" className="notice">
          {message}
        </p>
      )}
    </section>
  );
}
