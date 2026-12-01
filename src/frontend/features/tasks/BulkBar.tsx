import type { Task, TaskList } from '../../api/client';
import type { Confirm, Mutate } from './types';

export function BulkBar({
  selected,
  lists,
  pending,
  mutate,
  confirm,
}: {
  selected: Task[];
  lists: TaskList[] | undefined;
  pending: boolean;
  mutate: Mutate;
  confirm: Confirm;
}) {
  return (
    <div className="bulk-bar">
      <strong>{selected.length} selected</strong>
      <button
        disabled={pending}
        onClick={() =>
          mutate('/bulk', 'POST', {
            items: selected.map(({ id, version }) => ({
              id,
              version,
            })),
            action: 'complete',
          })
        }
      >
        Complete selected
      </button>
      <select
        disabled={pending}
        aria-label="Move selected tasks"
        defaultValue=""
        onChange={(e) => {
          if (e.target.value)
            mutate('/bulk', 'POST', {
              items: selected.map(({ id, version }) => ({
                id,
                version,
              })),
              action: 'move',
              list_id: e.target.value,
            });
        }}
      >
        <option value="">Move to…</option>
        {lists?.map((list) => (
          <option key={list.id} value={list.id}>
            {list.name}
          </option>
        ))}
      </select>
      <select
        aria-label="Reprioritize selected tasks"
        disabled={pending}
        defaultValue=""
        onChange={(e) => {
          if (e.target.value)
            mutate('/bulk', 'POST', {
              items: selected.map(({ id, version }) => ({
                id,
                version,
              })),
              action: 'priority',
              priority: e.target.value,
            });
        }}
      >
        <option value="">Set priority…</option>
        <option>LOW</option>
        <option>MEDIUM</option>
        <option>HIGH</option>
      </select>
      <button
        disabled={pending}
        onClick={() =>
          confirm(
            `Move ${selected.length} selected tasks to Trash?`,
            async () => {
              await mutate('/bulk', 'POST', {
                items: selected.map(({ id, version }) => ({
                  id,
                  version,
                })),
                action: 'trash',
                confirmed: true,
              });
            },
          )
        }
      >
        Trash selected
      </button>
    </div>
  );
}
