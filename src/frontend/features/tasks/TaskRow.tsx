import { Trash2 } from 'lucide-react';
import {
  statusLabel,
  taskInput,
  type Task,
  type TaskList,
} from '../../api/client';
import type { Confirm, Mutate } from './types';

export function TaskRow({
  task,
  trash,
  lists,
  selected,
  onSelect,
  open,
  pending,
  mutate,
  confirm,
}: {
  task: Task;
  trash: boolean;
  lists: TaskList[] | undefined;
  selected: boolean;
  onSelect: (checked: boolean) => void;
  open: (task: Task) => void;
  pending: boolean;
  mutate: Mutate;
  confirm: Confirm;
}) {
  return (
    <article className="task-row">
      {!trash && (
        <input
          type="checkbox"
          aria-label={`Select ${task.title}`}
          checked={selected}
          onChange={(e) => onSelect(e.target.checked)}
        />
      )}
      {!trash && (
        <button
          className={`complete-button ${task.status === 'COMPLETED' ? 'done' : ''}`}
          disabled={pending}
          aria-label={`${task.status === 'COMPLETED' ? 'Reopen' : 'Complete'} ${task.title}`}
          onClick={() =>
            mutate(`/tasks/${task.id}`, 'PUT', {
              ...taskInput(task),
              version: task.version,
              status: task.status === 'COMPLETED' ? 'TODO' : 'COMPLETED',
            })
          }
        >
          {task.status === 'COMPLETED' ? '✓' : ''}
        </button>
      )}
      <div className="task-title">
        {!trash ? (
          <button
            className={task.status === 'COMPLETED' ? 'completed-title' : ''}
            onClick={() => open(task)}
          >
            {task.title}
          </button>
        ) : (
          <strong>{task.title}</strong>
        )}
        <small>
          {lists?.find((list) => list.id === task.list_id)?.name}{' '}
          {task.checklist.length > 0 &&
            `· ${task.checklist.filter((item) => item.completed).length}/${task.checklist.length} checklist`}
        </small>
      </div>
      <span className={`priority priority-${task.priority.toLowerCase()}`}>
        {task.priority.toLowerCase()}
      </span>
      <span className="task-date">{task.due_date || 'No date'}</span>
      <span className="status-pill">{statusLabel[task.status]}</span>
      {trash ? (
        <div className="actions">
          <button
            disabled={pending}
            onClick={() =>
              mutate(`/tasks/${task.id}/restore`, 'POST', {
                confirmed: true,
                version: task.version,
              })
            }
          >
            Restore
          </button>
          <button
            className="danger-text"
            disabled={pending}
            onClick={() =>
              confirm(`Permanently delete “${task.title}”?`, async () => {
                await mutate(`/tasks/${task.id}/permanent`, 'DELETE', {
                  confirmed: true,
                  version: task.version,
                });
              })
            }
          >
            Delete permanently
          </button>
        </div>
      ) : (
        <button
          disabled={pending}
          aria-label={`Delete ${task.title}`}
          onClick={() =>
            confirm(
              `Move “${task.title}” to Trash? You can restore it within 30 days.`,
              async () => {
                await mutate(`/tasks/${task.id}`, 'DELETE', {
                  confirmed: true,
                  version: task.version,
                });
              },
            )
          }
        >
          <Trash2 size={16} />
        </button>
      )}
    </article>
  );
}
