import { statusLabel, type Tag, type TaskList } from '../../api/client';
import { Field } from '../../components/Dialog';
import type { TaskFilterValues } from './types';

export function TaskFilters({
  filters,
  onFilter,
  lists,
  tags,
}: {
  filters: TaskFilterValues;
  onFilter: (value: Partial<TaskFilterValues>) => void;
  lists: TaskList[] | undefined;
  tags: Tag[] | undefined;
}) {
  return (
    <div className="filters">
      <Field label="Search titles">
        <input
          type="search"
          placeholder="Find a task…"
          value={filters.q}
          onChange={(e) => onFilter({ q: e.target.value })}
        />
      </Field>
      <Field label="Filter list">
        <select
          value={filters.list_id}
          onChange={(e) => onFilter({ list_id: e.target.value })}
        >
          <option value="">All lists</option>
          {lists?.map((list) => (
            <option value={list.id} key={list.id}>
              {list.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Filter status">
        <select
          value={filters.status}
          onChange={(e) => onFilter({ status: e.target.value })}
        >
          <option value="">All statuses</option>
          {Object.entries(statusLabel).map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Filter priority">
        <select
          value={filters.priority}
          onChange={(e) => onFilter({ priority: e.target.value })}
        >
          <option value="">All priorities</option>
          <option>LOW</option>
          <option>MEDIUM</option>
          <option>HIGH</option>
        </select>
      </Field>
      <Field label="Filter tag">
        <select
          value={filters.tag_id}
          onChange={(e) => onFilter({ tag_id: e.target.value })}
        >
          <option value="">All tags</option>
          {tags?.map((tag) => (
            <option key={tag.id} value={tag.id}>
              {tag.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Due category">
        <select
          value={filters.due}
          onChange={(e) => onFilter({ due: e.target.value })}
        >
          <option value="">Any date</option>
          <option value="today">Today</option>
          <option value="upcoming">Upcoming</option>
          <option value="overdue">Overdue</option>
          <option value="undated">Undated</option>
        </select>
      </Field>
      <Field label="Sort by">
        <select
          value={filters.sort}
          onChange={(e) => onFilter({ sort: e.target.value })}
        >
          <option value="due_date">Due date</option>
          <option value="priority">Priority</option>
          <option value="created_at">Newest first</option>
        </select>
      </Field>
    </div>
  );
}
