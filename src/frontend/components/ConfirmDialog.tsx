import { Dialog } from './Dialog';

export function ConfirmDialog({
  confirmation,
  pending,
  setPending,
  failed,
  close,
}: {
  confirmation: { message: string; action: () => Promise<void> };
  pending: boolean;
  setPending: (pending: boolean) => void;
  failed: (message: string) => void;
  close: () => void;
}) {
  return (
    <Dialog
      title="Confirm action"
      close={() => {
        if (!pending) close();
      }}
    >
      <p>{confirmation.message}</p>
      <div className="actions">
        <button disabled={pending} onClick={close}>
          Cancel
        </button>
        <button
          className="danger"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            try {
              await confirmation.action();
              close();
            } catch (error) {
              failed((error as Error).message);
              close();
            } finally {
              setPending(false);
            }
          }}
        >
          Confirm
        </button>
      </div>
    </Dialog>
  );
}
