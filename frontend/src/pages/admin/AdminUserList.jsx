import React, { useEffect, useState } from "react";
import axiosClient from "../../services/axiosClient";
import { toast } from "react-hot-toast";
import {
  FaTrash,
  FaLock,
  FaUnlock,
  FaUserShield,
  FaQuestion,
  FaReply,
} from "react-icons/fa";

const AdminUserList = () => {
  const [users, setUsers] = useState([]);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);

  const fetchUsers = async (reset = false) => {
    if (loading) return;
    setLoading(true);
    try {
      const res = await axiosClient.get("/admin/users", {
        params: { page, limit: 10, identifier: query },
      });

      if (reset) {
        setUsers(res.data.users);
      } else {
        setUsers((prev) => [...prev, ...res.data.users]);
      }

      const totalLoaded = reset
        ? res.data.users.length
        : users.length + res.data.users.length;

      setHasMore(totalLoaded < res.data.total);
    } catch {
      toast.error("Không thể tải danh sách người dùng");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPage(1);
    fetchUsers(true);
  }, [query]);

  useEffect(() => {
    if (page > 1) fetchUsers();
  }, [page]);

  useEffect(() => {
    const handleScroll = () => {
      if (
        window.innerHeight + document.documentElement.scrollTop + 120 >=
        document.documentElement.scrollHeight
      ) {
        if (hasMore && !loading) {
          setPage((prev) => prev + 1);
        }
      }
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, [hasMore, loading]);

  const handleAction = async (userId, actionType) => {
    try {
      let res;
      switch (actionType) {
        case "toggle-disable":
          res = await axiosClient.put(`/admin/users/${userId}/toggle-disable`);
          break;
        case "delete":
          if (!window.confirm("Bạn có chắc muốn xoá người dùng này?")) return;
          res = await axiosClient.delete(`/admin/users/${userId}`);
          break;
        case "grant-admin":
          res = await axiosClient.patch(`/admin/users/${userId}/set-admin`);
          break;
        case "toggle-ask":
          res = await axiosClient.patch(`/admin/users/${userId}/toggle-ask`);
          break;
        case "toggle-answer":
          res = await axiosClient.patch(`/admin/users/${userId}/toggle-answer`);
          break;
        default:
          return;
      }

      toast.success(res?.data?.message || "Thao tác thành công");
      setPage(1);
      fetchUsers(true);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Thao tác thất bại");
    }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8 border-b pb-6">
        <h1 className="text-2xl font-semibold text-gray-900">
          Quản lý người dùng
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Kiểm soát quyền hạn và trạng thái tài khoản
        </p>
      </div>

      {/* Search */}
      <input
        type="text"
        placeholder="Tìm theo mã định danh..."
        className="mb-6 px-4 py-2 border border-gray-300 rounded-lg w-full max-w-md text-sm focus:ring-2 focus:ring-gray-300"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      {/* Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="min-w-full text-sm table-fixed">
          <thead className="bg-gray-50 text-gray-500 uppercase text-xs tracking-wide">
            <tr>
              <th className="px-6 py-4 w-[20%]">Email</th>
              <th className="px-6 py-4 w-[15%]">Định danh</th>
              <th className="px-6 py-4 w-[10%]">Vai trò</th>
              <th className="px-6 py-4 w-[10%]">Hỏi</th>
              <th className="px-6 py-4 w-[10%]">Trả lời</th>
              <th className="px-6 py-4 w-[15%]">Trạng thái</th>
              <th className="px-6 py-4 text-right w-[20%]">Hành động</th>
            </tr>
          </thead>

          <tbody className="divide-y">
            {users.map((user) => (
              <tr key={user._id} className="hover:bg-gray-50 transition">
                <td className="px-6 py-4 font-medium text-gray-800 truncate">
                  {user.email}
                </td>

                <td className="px-6 py-4 text-gray-600">
                  @{user.identifier || "—"}
                </td>

                <td className="px-6 py-4">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      user.role === "admin"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {user.role === "admin" ? "Admin" : "User"}
                  </span>
                </td>

                <td className="px-6 py-4">
                  <span
                    className={`text-sm font-medium ${
                      user.canAsk ? "text-green-600" : "text-red-500"
                    }`}
                  >
                    {user.canAsk ? "✔" : "✖"}
                  </span>
                </td>

                <td className="px-6 py-4">
                  <span
                    className={`text-sm font-medium ${
                      user.canAnswer ? "text-green-600" : "text-red-500"
                    }`}
                  >
                    {user.canAnswer ? "✔" : "✖"}
                  </span>
                </td>

                <td className="px-6 py-4">
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-medium ${
                      user.isDisabled
                        ? "bg-red-50 text-red-600"
                        : "bg-green-50 text-green-600"
                    }`}
                  >
                    {user.isDisabled ? "Vô hiệu hoá" : "Hoạt động"}
                  </span>
                </td>

                <td className="px-6 py-4">
                  {user.role !== "admin" && (
                    <div className="flex justify-end gap-2 flex-wrap">
                      <ActionBtn
                        onClick={() => handleAction(user._id, "grant-admin")}
                        icon={<FaUserShield />}
                        label="Admin"
                      />
                      <ActionBtn
                        onClick={() => handleAction(user._id, "toggle-ask")}
                        icon={<FaQuestion />}
                        label={user.canAsk ? "Cấm hỏi" : "Cho hỏi"}
                      />
                      <ActionBtn
                        onClick={() => handleAction(user._id, "toggle-answer")}
                        icon={<FaReply />}
                        label={user.canAnswer ? "Cấm trả lời" : "Cho trả lời"}
                      />
                      <ActionBtn
                        onClick={() => handleAction(user._id, "toggle-disable")}
                        icon={user.isDisabled ? <FaUnlock /> : <FaLock />}
                        label={user.isDisabled ? "Mở" : "Khoá"}
                      />
                      <ActionBtn
                        danger
                        onClick={() => handleAction(user._id, "delete")}
                        icon={<FaTrash />}
                        label="Xoá"
                      />
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {loading && (
          <p className="text-center py-6 text-gray-400">Đang tải dữ liệu…</p>
        )}

        {!loading && users.length === 0 && (
          <p className="text-center py-6 text-gray-400">
            Không có người dùng nào
          </p>
        )}
      </div>
    </div>
  );
};

const ActionBtn = ({ icon, label, onClick, danger }) => (
  <button
    onClick={onClick}
    className={`flex items-center gap-1 px-3 py-1 text-xs rounded-md border transition ${
      danger
        ? "border-red-200 text-red-600 hover:bg-red-50"
        : "border-gray-300 text-gray-700 hover:bg-gray-100"
    }`}
  >
    {icon}
    {label}
  </button>
);

export default AdminUserList;
