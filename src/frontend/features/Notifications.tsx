import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { request, type Task } from '../api/client';

export function Notifications({ open }: { open: (task: Task) => void }) {
  const notifications = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      request<
        {
          id: string;
          task_id: string;
          title: string;
          read_at: string | null;
          created_at: string;
        }[]
      >('/notifications'),
    refetchInterval: 30000,
  });
  const [error, setError] = useState('');
  async function act(id: string, taskId: string) {
    try {
      await request(`/notifications/${id}/read`, 'POST');
      await notifications.refetch();
      open(await request<Task>(`/tasks/${taskId}`));
    } catch (error) {
      setError((error as Error).message);
    }
  }
  return (
    <section className="panel">
      <h2>Notifications</h2>
      {(error || notifications.error) && (
        <p role="alert">{error || notifications.error?.message}</p>
      )}
      {notifications.data?.length === 0 && <p>You’re all caught up.</p>}
      {notifications.data?.map((item) => (
        <article className="notification" key={item.id}>
          <button onClick={() => act(item.id, item.task_id)}>
            {item.title}
          </button>
          <span>
            {item.read_at ? 'Read' : 'Unread'} ·{' '}
            {new Date(item.created_at).toLocaleString()}
          </span>
        </article>
      ))}
    </section>
  );
}
