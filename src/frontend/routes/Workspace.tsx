import { useState, type FormEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  ListTodo,
  Bell,
  Settings2,
  Users,
  ArrowDownToLine,
  Trash2,
  Plus,
} from 'lucide-react';
import {
  request,
  type Account,
  type Dashboard,
  type Task,
  type TaskList,
  type TaskPage,
  type Tag,
} from '../api/client';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Dialog, Field } from '../components/Dialog';
import { AdminAccounts } from '../features/AdminAccounts';
import { CalendarView } from '../features/CalendarView';
import { Notifications } from '../features/Notifications';
import { Portability } from '../features/Portability';
import { Reports } from '../features/Reports';
import { Settings } from '../features/Settings';
import { TaskEditor } from '../features/TaskEditor';
import { BulkBar } from '../features/tasks/BulkBar';
import { TaskFilters } from '../features/tasks/TaskFilters';
import { TaskRow } from '../features/tasks/TaskRow';
import { TaskSummary } from '../features/tasks/TaskSummary';
import type { TaskFilterValues } from '../features/tasks/types';
import { WorkspaceSidebar } from './WorkspaceSidebar';
import type { NavItem, View } from './workspace-types';

export function Workspace({
  account,
  signedOut,
}: {
  account: Account;
  signedOut: () => void;
}) {
  const cache = useQueryClient();
  const [view, setView] = useState<View>('tasks');
  const [filters, setFilters] = useState<TaskFilterValues>({
    q: '',
    list_id: '',
    status: '',
    priority: '',
    tag_id: '',
    due: '',
    sort: 'due_date',
  });
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Task[]>([]);
  const [editor, setEditor] = useState<{ task: Task | null } | null>(null);
  const [manage, setManage] = useState<{
    kind: 'list' | 'tag';
    id?: string;
    version?: number;
  } | null>(null);
  const [name, setName] = useState('');
  const [message, setMessage] = useState('');
  const [pending, setPending] = useState(false);
  const [confirmation, setConfirmation] = useState<{
    message: string;
    action: () => Promise<void>;
  } | null>(null);
  const lists = useQuery({
    queryKey: ['lists'],
    queryFn: () => request<TaskList[]>('/lists'),
  });
  const tags = useQuery({
    queryKey: ['tags'],
    queryFn: () => request<Tag[]>('/tags'),
  });
  const dashboard = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => request<Dashboard>('/dashboard'),
  });
  const params = new URLSearchParams(
    Object.entries(filters).filter(([, value]) => value),
  );
  params.set('page', String(page));
  params.set('trashed', String(view === 'trash'));
  const tasks = useQuery({
    queryKey: ['tasks', filters, page, view],
    queryFn: () => request<TaskPage>(`/tasks?${params}`),
    enabled: view === 'tasks' || view === 'trash',
  });
  const changed = async () => {
    setSelected([]);
    await cache.invalidateQueries();
  };
  const confirm = (text: string, action: () => Promise<void>) =>
    setConfirmation({ message: text, action });
  async function mutate(path: string, method: string, data?: unknown) {
    setPending(true);
    setMessage('');
    try {
      await request(path, method, data);
      await changed();
      setMessage('Saved.');
      return true;
    } catch (error) {
      setMessage((error as Error).message);
      return false;
    } finally {
      setPending(false);
    }
  }
  function startManage(
    kind: 'list' | 'tag',
    item?: { id: string; name: string; version?: number },
  ) {
    setName(item?.name ?? '');
    setManage(item ? { kind, id: item.id, version: item.version } : { kind });
  }
  function filter(value: Partial<TaskFilterValues>) {
    setFilters((old) => ({ ...old, ...value }));
    setPage(1);
    setSelected([]);
  }
  function navigate(value: View) {
    setView(value);
    setPage(1);
    setSelected([]);
    setMessage('');
  }
  async function manageSubmit(event: FormEvent) {
    event.preventDefault();
    if (!manage) return;
    const path = manage.kind === 'list' ? '/lists' : '/tags';
    if (
      await mutate(
        path + (manage.id ? `/${manage.id}` : ''),
        manage.id ? 'PATCH' : 'POST',
        {
          name,
          ...(manage.kind === 'list' && manage.id
            ? { version: manage.version }
            : {}),
        },
      )
    )
      setManage(null);
  }
  const nav: readonly NavItem[] = [
    { value: 'tasks', label: 'My tasks', icon: ListTodo },
    { value: 'calendar', label: 'Calendar', icon: CalendarDays },
    { value: 'reports', label: 'Reports', icon: ChartNoAxesColumnIncreasing },
    { value: 'notifications', label: 'Notifications', icon: Bell },
    { value: 'trash', label: 'Trash', icon: Trash2 },
    { value: 'data', label: 'Import & export', icon: ArrowDownToLine },
    { value: 'settings', label: 'Settings', icon: Settings2 },
    ...(account.role === 'ADMIN'
      ? [{ value: 'admin' as const, label: 'Administration', icon: Users }]
      : []),
  ] as const;
  const activeError =
    lists.error ||
    tags.error ||
    dashboard.error ||
    (view === 'tasks' || view === 'trash' ? tasks.error : null);
  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <WorkspaceSidebar
        account={account}
        nav={nav}
        view={view}
        navigate={navigate}
        lists={lists.data}
        tags={tags.data}
        onFilter={filter}
        startManage={startManage}
        confirm={confirm}
        mutate={mutate}
        pending={pending}
        signedOut={signedOut}
      />
      <main id="main" className="workspace">
        <header className="workspace-header">
          <div>
            <p className="eyebrow">MAKE SPACE FOR PROGRESS</p>
            <h1>
              {view === 'tasks'
                ? 'Your day, a little clearer.'
                : nav.find((item) => item.value === view)?.label}
            </h1>
            <p className="muted">
              {view === 'tasks'
                ? 'Small steps add up. Let’s take the next one.'
                : 'Keep everything moving, at your pace.'}
            </p>
          </div>
          {view === 'tasks' && (
            <button
              className="primary"
              disabled={!lists.data?.length || pending}
              onClick={() => setEditor({ task: null })}
            >
              <Plus size={17} /> New task
            </button>
          )}
        </header>
        {message && (
          <div className="notice" role="status">
            {message}
            <button aria-label="Dismiss message" onClick={() => setMessage('')}>
              ×
            </button>
          </div>
        )}
        {activeError && (
          <div className="error" role="alert">
            {activeError.message}
            <button onClick={() => cache.invalidateQueries()}>Retry</button>
            <button onClick={signedOut}>Return to login</button>
          </div>
        )}
        {view === 'tasks' && (
          <TaskSummary dashboard={dashboard.data} onFilter={filter} />
        )}
        {(view === 'tasks' || view === 'trash') && (
          <section className="task-section">
            <div className="section-title">
              <h2>
                {view === 'trash' ? 'Recently deleted' : 'Your tasks'}{' '}
                <span className="count">{tasks.data?.total ?? 0}</span>
              </h2>
              <button
                onClick={() => {
                  filter({
                    q: '',
                    list_id: '',
                    status: '',
                    priority: '',
                    tag_id: '',
                    due: '',
                    sort: 'due_date',
                  });
                }}
              >
                Reset filters
              </button>
            </div>
            {view === 'trash' && (
              <p className="muted">
                Restore tasks within 30 days. Permanent deletion cannot be
                undone.
              </p>
            )}
            <TaskFilters
              filters={filters}
              onFilter={filter}
              lists={lists.data}
              tags={tags.data}
            />
            {selected.length > 0 && (
              <BulkBar
                selected={selected}
                lists={lists.data}
                pending={pending}
                mutate={mutate}
                confirm={confirm}
              />
            )}
            {tasks.isPending ? (
              <p role="status">Loading tasks…</p>
            ) : tasks.data?.items.length === 0 ? (
              <div className="empty">
                <ListTodo size={42} aria-hidden="true" />
                <h3>A little breathing room.</h3>
                <p>
                  {lists.data?.length
                    ? 'No tasks match these filters. Start fresh or adjust your view.'
                    : 'Create your first list to give your tasks a home.'}
                </p>
                {!lists.data?.length && (
                  <button
                    className="primary"
                    onClick={() => startManage('list')}
                  >
                    Create your first list
                  </button>
                )}
              </div>
            ) : (
              <div className="task-list">
                {tasks.data?.items.map((task) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    trash={view === 'trash'}
                    lists={lists.data}
                    selected={selected.some((item) => item.id === task.id)}
                    onSelect={(checked) =>
                      setSelected(
                        checked
                          ? [...selected, task]
                          : selected.filter((item) => item.id !== task.id),
                      )
                    }
                    open={(task) => setEditor({ task })}
                    pending={pending}
                    mutate={mutate}
                    confirm={confirm}
                  />
                ))}
              </div>
            )}
            <div className="pagination">
              <span>
                Page {page} · {tasks.data?.total ?? 0} tasks
              </span>
              <button
                disabled={page === 1 || tasks.isFetching}
                onClick={() => {
                  setPage(page - 1);
                  setSelected([]);
                }}
              >
                Previous
              </button>
              <button
                disabled={
                  !tasks.data ||
                  page * tasks.data.page_size >= tasks.data.total ||
                  tasks.isFetching
                }
                onClick={() => {
                  setPage(page + 1);
                  setSelected([]);
                }}
              >
                Next
              </button>
            </div>
          </section>
        )}
        {view === 'calendar' && (
          <CalendarView open={(task) => setEditor({ task })} />
        )}
        {view === 'reports' && <Reports timezone={account.timezone} />}
        {view === 'notifications' && (
          <Notifications open={(task) => setEditor({ task })} />
        )}
        {view === 'data' && <Portability changed={changed} />}
        {view === 'admin' && <AdminAccounts confirm={confirm} />}
        {view === 'settings' && (
          <Settings
            account={account}
            changed={changed}
            signedOut={signedOut}
            confirm={confirm}
          />
        )}
        <footer>
          Room for your next good idea.{' '}
          <span>TaskTrack · {account.timezone}</span>
        </footer>
      </main>
      {editor && (
        <TaskEditor
          task={editor.task}
          lists={lists.data || []}
          tags={tags.data || []}
          close={() => setEditor(null)}
          saved={changed}
        />
      )}
      {manage && (
        <Dialog
          title={`${manage.id ? 'Rename' : 'Create'} ${manage.kind}`}
          close={() => {
            if (!pending) setManage(null);
          }}
        >
          <form onSubmit={manageSubmit}>
            <Field label="Name">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                pattern=".*\S.*"
                title="Enter a name with at least one non-space character."
                maxLength={manage.kind === 'list' ? 100 : 40}
                autoFocus
              />
            </Field>
            <div className="actions">
              <button
                type="button"
                disabled={pending}
                onClick={() => setManage(null)}
              >
                Cancel
              </button>
              <button className="primary" disabled={pending}>
                Save {manage.kind}
              </button>
            </div>
            {message && <p role="status">{message}</p>}
          </form>
        </Dialog>
      )}
      {confirmation && (
        <ConfirmDialog
          confirmation={confirmation}
          pending={pending}
          setPending={setPending}
          failed={setMessage}
          close={() => setConfirmation(null)}
        />
      )}
    </div>
  );
}
