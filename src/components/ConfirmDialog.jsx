import Modal from './Modal.jsx';

export default function ConfirmDialog({ open, title, message, confirmText, onCancel, onConfirm }) {
  return (
    <Modal title={title} open={open} onClose={onCancel} width="max-w-md">
      <p className="text-sm text-slate-600">{message}</p>
      <div className="mt-5 flex justify-end gap-3">
        <button className="rounded-md border border-slate-200 px-4 py-2 text-sm" onClick={onCancel}>
          إلغاء
        </button>
        <button className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white" onClick={onConfirm}>
          {confirmText}
        </button>
      </div>
    </Modal>
  );
}
