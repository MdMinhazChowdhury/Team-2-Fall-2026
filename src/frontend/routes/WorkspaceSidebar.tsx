import { CheckCheck, LogOut, Pencil, Plus } from 'lucide-react';
import type { Account, Tag, TaskList } from '../api/client';
import type {
  Confirm,
  Mutate,
  TaskFilterValues,
} from '../features/tasks/types';
import type { NavItem, View } from './workspace-types';

export function WorkspaceSidebar({
  account,
  nav,
  view,
  navigate,
  lists,
  tags,
  onFilter,
  startManage,
  confirm,
  mutate,
  pending,
  signedOut,
}: {
  account: Account;
  nav: readonly NavItem[];
  view: View;
  navigate: (value: View) => void;
  lists: TaskList[] | undefined;
  tags: Tag[] | undefined;
  onFilter: (value: Partial<TaskFilterValues>) => void;
  startManage: (
    kind: 'list' | 'tag',
    item?: { id: string; name: string; version?: number },
  ) => void;
  confirm: Confirm;
  mutate: Mutate;
  pending: boolean;
  signedOut: () => void;
}) {
  return (
    <aside className="sidebar">
      <a href="#main" className="brand">
        <CheckCheck aria-hidden="true" />
        TaskTrack
        <span className="brand-dot" />
      </a>
      <p className="sidebar-caption">A LITTLE MORE ORGANIZED</p>
      <nav aria-label="Main navigation">
        {nav.map((item) => (
          <button
            key={item.value}
            className={view === item.value ? 'active' : ''}
            aria-current={view === item.value ? 'page' : undefined}
            onClick={() => navigate(item.value)}
          >
            <item.icon size={18} aria-hidden="true" />
            {item.label}
          </button>
        ))}
      </nav>
      <div className="sidebar-section">
        <h2>Your lists</h2>
        <button aria-label="Create list" onClick={() => startManage('list')}>
          <Plus size={16} />
        </button>
      </div>
      {lists?.map((list) => (
        <div className="sidebar-list" key={list.id}>
          <button
            onClick={() => {
              navigate('tasks');
              onFilter({ list_id: list.id });
            }}
          >
            <span className="list-dot" />
            {list.name}
          </button>
          <button
            aria-label={`Rename list ${list.name}`}
            onClick={() => startManage('list', list)}
          >
            <Pencil size={13} />
          </button>
          <button
            aria-label={`Delete list ${list.name}`}
            onClick={() =>
              confirm(
                `Delete “${list.name}”? Lists must be empty, including Trash.`,
                async () => {
                  if (
                    await mutate(`/lists/${list.id}`, 'DELETE', {
                      confirmed: true,
                      version: list.version,
                    })
                  )
                    onFilter({ list_id: '' });
                },
              )
            }
          >
            ×
          </button>
        </div>
      ))}
      <div className="sidebar-section">
        <h2>Tags</h2>
        <button aria-label="Create tag" onClick={() => startManage('tag')}>
          <Plus size={16} />
        </button>
      </div>
      <div className="sidebar-tags">
        {tags?.map((tag) => (
          <div key={tag.id}>
            <button
              onClick={() => {
                navigate('tasks');
                onFilter({ tag_id: tag.id });
              }}
            >
              # {tag.name}
            </button>
            <button
              aria-label={`Rename tag ${tag.name}`}
              onClick={() => startManage('tag', tag)}
            >
              ✎
            </button>
            <button
              aria-label={`Delete tag ${tag.name}`}
              onClick={() =>
                confirm(
                  `Delete tag “${tag.name}”? Tasks will be retained.`,
                  async () => {
                    if (await mutate(`/tags/${tag.id}`, 'DELETE'))
                      onFilter({ tag_id: '' });
                  },
                )
              }
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <div className="account-block">
        <span className="avatar">{account.email[0].toUpperCase()}</span>
        <span className="account-email">{account.email}</span>
        <button
          aria-label="Log out"
          disabled={pending}
          onClick={async () => {
            if (await mutate('/auth/logout', 'POST')) signedOut();
          }}
        >
          <LogOut size={16} />
        </button>
      </div>
    </aside>
  );
}
