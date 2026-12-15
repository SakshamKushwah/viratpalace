import { AlertTriangle } from 'lucide-react';
import AdminModal from './AdminModal';
import Button from '../common/Button';

export default function ConfirmDialog({
  isOpen,
  title = 'Confirm Action',
  message,
  confirmLabel = 'Delete',
  isBusy = false,
  onConfirm,
  onCancel,
}) {
  return (
    <AdminModal
      isOpen={isOpen}
      title={title}
      onClose={isBusy ? () => {} : onCancel}
      maxWidthClass="max-w-md"
    >
      <div className="flex flex-col gap-5">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-md bg-status-booked/10 border border-status-booked/30 flex items-center justify-center shrink-0">
            <AlertTriangle
              className="w-5 h-5 text-status-booked"
              aria-hidden="true"
            />
          </div>
          <p className="font-body text-body-md text-light-on-surface text-pretty">
            {message}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-3 border-t border-light-outline-variant">
          <Button
            variant="outline"
            size="sm"
            onClick={onCancel}
            disabled={isBusy}
          >
            Cancel
          </Button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isBusy}
            className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] rounded-md bg-status-booked text-pure-white font-label text-label-lg hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {isBusy ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </AdminModal>
  );
}
