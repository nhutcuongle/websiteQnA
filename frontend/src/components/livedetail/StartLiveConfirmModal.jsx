export default function StartLiveConfirmModal({ open, onClose, onConfirm }) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white p-5 rounded-lg w-96 text-center">
        <h2 className="text-lg font-bold mb-4">Tạo livestream mới</h2>
        <p className="mb-4">Bạn có muốn tạo livestream không?</p>

        <div className="flex justify-center gap-4">
          <button
            className="px-4 py-2 bg-gray-300 rounded"
            onClick={onClose}
          >
            Không
          </button>
          <button
            className="px-4 py-2 bg-blue-500 text-white rounded"
            onClick={onConfirm}
          >
            Có
          </button>
        </div>
      </div>
    </div>
  );
}
