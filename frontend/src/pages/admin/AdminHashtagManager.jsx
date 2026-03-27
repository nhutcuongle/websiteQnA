import { useEffect, useState } from "react";
import axiosClient from "../../services/axiosClient";
import { toast } from "react-hot-toast";
import HashtagQuestionList from "../../components/HashtagQuestionList";

function AdminHashtagManager() {
  const [hashtags, setHashtags] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedHashtagId, setSelectedHashtagId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectAll, setSelectAll] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchHashtags();
  }, []);

  const fetchHashtags = async () => {
    try {
      setLoading(true);
      const res = await axiosClient.get("/admin/hashtags");
      setHashtags(res.data);
    } catch {
      toast.error("Không thể tải hashtag");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Xoá hashtag này?")) return;
    try {
      await axiosClient.delete(`/admin/hashtags/${id}`);
      setHashtags((prev) => prev.filter((h) => h._id !== id));
      toast.success("Đã xoá hashtag");
    } catch {
      toast.error("Lỗi khi xoá");
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return toast.error("Chưa chọn hashtag");
    if (!window.confirm("Xoá các hashtag đã chọn?")) return;

    try {
      await axiosClient.delete(`/admin/hashtags/bulk-delete`, {
        data: { ids: selectedIds },
      });
      toast.success(`Đã xoá ${selectedIds.length} hashtag`);
      setSelectedIds([]);
      setSelectAll(false);
      fetchHashtags();
    } catch {
      toast.error("Xoá hàng loạt thất bại");
    }
  };

  const handleUpdate = async (id, name) => {
    try {
      await axiosClient.put(`/admin/hashtags/${id}`, { name });
      toast.success("Đã cập nhật");
      fetchHashtags();
    } catch {
      toast.error("Lỗi cập nhật");
    }
  };

  const filtered = hashtags.filter((h) =>
    h.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8 border-b pb-6">
        <h1 className="text-2xl font-semibold text-gray-900">
          Quản lý hashtag
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Quản lý và kiểm soát hashtag
        </p>
      </div>

      <div className="flex justify-between mb-6 gap-4">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Tìm hashtag..."
          className="px-4 py-2 border border-gray-300 rounded-lg w-full max-w-sm text-sm"
        />

        <button
          onClick={handleBulkDelete}
          className="px-4 py-2 text-sm rounded-md border border-red-200 text-red-600 hover:bg-red-50"
        >
          Xoá ({selectedIds.length})
        </button>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="min-w-full text-sm table-fixed">
          <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
            <tr>
              <th className="px-6 py-4 w-[5%] text-center align-middle">
                <input
                  type="checkbox"
                  checked={selectAll}
                  onChange={() => {
                    setSelectAll(!selectAll);
                    setSelectedIds(
                      !selectAll ? filtered.map((h) => h._id) : []
                    );
                  }}
                />
              </th>

              <th className="px-6 py-4 w-[35%] text-left">Hashtag</th>

              <th className="px-6 py-4 w-[15%] text-center">Bài viết</th>

              <th className="px-6 py-4 w-[20%] text-left">Ngày tạo</th>

              <th className="px-6 py-4 w-[25%] text-right">Hành động</th>
            </tr>
          </thead>

          <tbody className="divide-y">
            {filtered.map((h) => (
              <tr key={h._id} className="hover:bg-gray-50">
                {/* Checkbox */}
                <td className="px-6 py-4 text-center align-middle">
                  <input
                    type="checkbox"
                    checked={selectedIds.includes(h._id)}
                    onChange={() =>
                      setSelectedIds((prev) =>
                        prev.includes(h._id)
                          ? prev.filter((x) => x !== h._id)
                          : [...prev, h._id]
                      )
                    }
                  />
                </td>

                {/* Hashtag */}
                <td className="px-6 py-4 text-left align-middle">
                  <span className="font-medium truncate block">#{h.name}</span>
                </td>

                {/* Count */}
                <td className="px-6 py-4 text-center align-middle">
                  <span className="inline-block min-w-[24px]">
                    {h.questionCount}
                  </span>
                </td>

                {/* Date */}
                <td className="px-6 py-4 text-left align-middle text-gray-500">
                  {new Date(h.createdAt).toLocaleDateString()}
                </td>

                {/* Action */}
                <td className="px-6 py-4 text-right align-middle">
                  <div className="inline-flex justify-end">
                    <button
                      onClick={() => handleDelete(h._id)}
                      className="px-3 py-1 text-xs rounded-md border border-red-300 text-red-600 hover:bg-red-50"
                    >
                      Xoá
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedHashtagId && (
        <HashtagQuestionList
          hashtagId={selectedHashtagId}
          onClose={() => setSelectedHashtagId(null)}
        />
      )}
    </div>
  );
}

const EditableCell = ({ value, onSave }) => {
  const [editing, setEditing] = useState(false);
  const [temp, setTemp] = useState(value);

  return editing ? (
    <input
      autoFocus
      value={temp}
      onChange={(e) => setTemp(e.target.value)}
      onBlur={() => {
        if (temp.trim() && temp !== value) onSave(temp.trim());
        setEditing(false);
      }}
      className="border border-gray-300 px-2 py-1 rounded w-full text-sm"
    />
  ) : (
    <span
      onClick={() => setEditing(true)}
      className="cursor-pointer text-gray-800 hover:underline"
    >
      #{value}
    </span>
  );
};

const ActionBtn = ({ label, onClick, danger }) => (
  <button
    onClick={onClick}
    className={`px-3 py-1 text-xs rounded-md border transition ${
      danger
        ? "border-red-200 text-red-600 hover:bg-red-50"
        : "border-gray-300 text-gray-700 hover:bg-gray-100"
    }`}
  >
    {label}
  </button>
);

export default AdminHashtagManager;
