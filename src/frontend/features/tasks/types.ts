export type TaskFilterValues = {
  q: string;
  list_id: string;
  status: string;
  priority: string;
  tag_id: string;
  due: string;
  sort: string;
};

/** Sends a change to the API, refreshes cached data and reports whether it succeeded. */
export type Mutate = (
  path: string,
  method: string,
  data?: unknown,
) => Promise<boolean>;

/** Asks the user to confirm before running an action. */
export type Confirm = (message: string, action: () => Promise<void>) => void;
