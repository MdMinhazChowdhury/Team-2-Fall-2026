import type { Dashboard } from '../../api/client';
import type { TaskFilterValues } from './types';

export function TaskSummary({
  dashboard,
  onFilter,
}: {
  dashboard: Dashboard | undefined;
  onFilter: (value: Partial<TaskFilterValues>) => void;
}) {
  return (
    <section className="stats" aria-label="Task summary">
      {[
        {
          label: 'Due today',
          value: dashboard?.today,
          due: 'today',
        },
        {
          label: 'Coming up',
          value: dashboard?.upcoming,
          due: 'upcoming',
        },
        {
          label: 'Overdue',
          value: dashboard?.overdue,
          due: 'overdue',
        },
        {
          label: 'Completed',
          value: dashboard?.status.COMPLETED,
          due: '',
        },
      ].map((card, index) => (
        <button
          key={card.label}
          onClick={() =>
            onFilter({
              due: card.due,
              status: index === 3 ? 'COMPLETED' : '',
            })
          }
        >
          <span>{card.label}</span>
          <strong>{card.value ?? '—'}</strong>
          <small>
            {index === 3
              ? 'A moment for your progress'
              : 'Keep your next step in sight'}
          </small>
        </button>
      ))}
    </section>
  );
}
