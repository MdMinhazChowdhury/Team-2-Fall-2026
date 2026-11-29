import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { request } from '../api/client';
import { Field } from '../components/Dialog';
import { todayInZone } from '../utilities/dates';

export function Reports({ timezone }: { timezone: string }) {
  const today = todayInZone(timezone);
  const [start, setStart] = useState(today.slice(0, 8) + '01');
  const [end, setEnd] = useState(today);
  const report = useQuery({
    queryKey: ['reports', start, end],
    queryFn: () =>
      request<{
        completions: Record<string, number>;
        status: Record<string, number>;
      }>(`/reports?start=${start}&end=${end}`),
    enabled: Boolean(start && end),
  });
  return (
    <section className="panel">
      <h2>Productivity report</h2>
      <p className="muted">
        Completion events by day in your account timezone. Earlier completions
        remain in this history when a task is reopened or deleted.
      </p>
      <div className="form-grid">
        <Field label="From">
          <input
            type="date"
            value={start}
            onChange={(e) => setStart(e.target.value)}
            required
          />
        </Field>
        <Field label="Through">
          <input
            type="date"
            value={end}
            onChange={(e) => setEnd(e.target.value)}
            required
          />
        </Field>
      </div>
      {report.error && <p role="alert">{report.error.message}</p>}
      {report.data && (
        <>
          <p className="report-total">
            {Object.values(report.data.completions).reduce((a, b) => a + b, 0)}{' '}
            <span>tasks completed</span>
          </p>
          <div className="report-list">
            {Object.entries(report.data.completions).map(([date, count]) => (
              <div key={date}>
                <time>{date}</time>
                <meter
                  min={0}
                  max={Math.max(1, ...Object.values(report.data.completions))}
                  value={count}
                  aria-label={`${date}: ${count} completed tasks`}
                />
                <strong>{count}</strong>
              </div>
            ))}
          </div>
          <p>
            {Object.entries(report.data.status)
              .map(([name, value]) => `${name.replaceAll('_', ' ')}: ${value}`)
              .join(' · ')}
          </p>
        </>
      )}
    </section>
  );
}
