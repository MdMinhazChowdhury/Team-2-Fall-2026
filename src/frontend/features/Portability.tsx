import { useState } from 'react';
import { request } from '../api/client';
import { Field } from '../components/Dialog';

export function Portability({ changed }: { changed: () => void }) {
  const [preview, setPreview] = useState<{
    id: string;
    lists: number;
    tasks: number;
    tags: number;
    message: string;
  } | null>(null);
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  async function upload(file: File | undefined) {
    setPreview(null);
    setMessage('');
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setMessage('File must be at most 2 MiB');
      return;
    }
    setPending(true);
    try {
      const payload = JSON.parse(await file.text());
      setPreview(await request('/import/preview', 'POST', payload));
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  async function download() {
    setPending(true);
    setMessage('');
    try {
      const job = await request<{ id: string }>('/exports', 'POST');
      setMessage('Preparing your export in the background…');
      let ready = false;
      for (let attempt = 0; attempt < 90; attempt++) {
        const status = await request<{ status: string }>(`/exports/${job.id}`);
        if (status.status === 'ready') {
          ready = true;
          break;
        }
        if (status.status === 'failed')
          throw new Error('Export exceeded the supported limits.');
        await new Promise((resolve) => window.setTimeout(resolve, 1000));
      }
      if (!ready)
        throw new Error(
          'Export is still waiting for the worker. Check that the worker and scheduler are running, then retry.',
        );
      const payload = await request(`/exports/${job.id}/download`);
      setMessage('Export ready.');
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(payload, null, 2)], {
          type: 'application/json',
        }),
      );
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'tasktrack-export.json';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) {
      setMessage((error as Error).message);
    } finally {
      setPending(false);
    }
  }
  return (
    <section className="panel">
      <h2>Your data, with you</h2>
      <p>
        Export active lists, tasks, checklists, and tags in TaskTrack format v1.
        Schedules, reminders, activity history, and Trash are excluded.
      </p>
      <button disabled={pending} onClick={download}>
        Download export
      </button>
      <h3>Import from a TaskTrack export</h3>
      <p>
        Maximum 2 MiB, 100 lists, 500 tags and 5,000 tasks. Preview before
        applying. New lists/tasks are added; existing data is retained.
      </p>
      <Field label="Choose JSON export">
        <input
          type="file"
          accept=".json,application/json"
          disabled={pending}
          onChange={(e) => upload(e.target.files?.[0])}
        />
      </Field>
      {preview && (
        <div className="notice">
          <p>
            {preview.lists} lists · {preview.tasks} tasks · {preview.tags} tags
          </p>
          <p>{preview.message}</p>
          <button
            disabled={pending}
            className="primary"
            onClick={async () => {
              setPending(true);
              try {
                const result = await request<{ message: string }>(
                  `/import/${preview.id}/apply`,
                  'POST',
                );
                setMessage(result.message);
                setPreview(null);
                changed();
              } catch (error) {
                setMessage((error as Error).message);
              } finally {
                setPending(false);
              }
            }}
          >
            Confirm import
          </button>
          <button disabled={pending} onClick={() => setPreview(null)}>
            Cancel
          </button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
}
