import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { request, type Task, type TaskPage } from '../api/client';

export function CalendarView({ open }: { open: (task: Task) => void }) {
  const [anchor, setAnchor] = useState(new Date());
  const [mode, setMode] = useState('month');
  const first = new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    mode === 'month' ? 1 : anchor.getDate() - anchor.getDay(),
  );
  const end =
    mode === 'month'
      ? new Date(first.getFullYear(), first.getMonth() + 1, 0)
      : new Date(first.getFullYear(), first.getMonth(), first.getDate() + 6);
  const iso = (date: Date) =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  const tasks = useQuery({
    queryKey: ['calendar', iso(first), iso(end)],
    queryFn: async () => {
      const items: Task[] = [];
      let page = 1;
      while (true) {
        const result = await request<TaskPage>(
          `/tasks?due_from=${iso(first)}&due_through=${iso(end)}&page_size=100&page=${page++}`,
        );
        items.push(...result.items);
        if (items.length >= result.total) return items;
      }
    },
  });
  const days: Date[] = [];
  for (
    let date = new Date(first);
    date <= end;
    date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)
  )
    days.push(date);
  const navigate = (delta: number) =>
    setAnchor(
      mode === 'month'
        ? new Date(anchor.getFullYear(), anchor.getMonth() + delta, 1)
        : new Date(
            anchor.getFullYear(),
            anchor.getMonth(),
            anchor.getDate() + delta * 7,
          ),
    );
  return (
    <section>
      <div className="section-title">
        <h2>Calendar</h2>
        <div className="actions">
          <button onClick={() => navigate(-1)} aria-label="Previous period">
            ←
          </button>
          <strong>
            {anchor.toLocaleDateString(undefined, {
              month: 'long',
              year: 'numeric',
            })}
          </strong>
          <button onClick={() => navigate(1)} aria-label="Next period">
            →
          </button>
          <select
            aria-label="Calendar view"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
          >
            <option value="month">Month</option>
            <option value="week">Week</option>
          </select>
        </div>
      </div>
      {tasks.error && <p role="alert">{tasks.error.message}</p>}
      {tasks.isPending && <p role="status">Loading calendar…</p>}
      <div className="calendar">
        {days.map((day) => (
          <section key={iso(day)} className="calendar-day">
            <h3>
              {day.toLocaleDateString(undefined, {
                weekday: 'short',
                day: 'numeric',
              })}
            </h3>
            {tasks.data
              ?.filter((task) => task.due_date === iso(day))
              .map((task) => (
                <button
                  className="calendar-task"
                  key={task.id}
                  onClick={() => open(task)}
                >
                  {task.title}
                </button>
              ))}
          </section>
        ))}
      </div>
    </section>
  );
}
