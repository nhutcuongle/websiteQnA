import { useEffect, useState } from "react";
import axios from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

const ModerationLogs = () => {
  const { token } = useAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchLogs = async () => {
      try {
        const res = await axios.get("/moderation/logs", {
          headers: { Authorization: `Bearer ${token}` },
        });
        setLogs(res.data);
      } catch (err) {
        console.error("Lỗi khi lấy logs:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchLogs();
  }, [token]);

  return (
    <div className="p-8 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8 border-b pb-6">
        <h1 className="text-2xl font-semibold text-gray-100">
          Lịch sử kiểm duyệt
        </h1>
        <p className="text-sm text-gray-400 mt-1">
          Ghi nhận toàn bộ hành động kiểm duyệt trong hệ thống
        </p>
      </div>

      {/* Content */}
      <div className="bg-white/5 border border-gray-700 rounded-2xl overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-gray-400">
            Đang tải dữ liệu…
          </div>
        ) : logs.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            Chưa có hành động kiểm duyệt nào
          </div>
        ) : (
          <table className="min-w-full text-sm table-fixed">
            <thead className="bg-gray-800 text-gray-400 uppercase text-xs">
              <tr>
                <th className="px-6 py-4 w-[16%] text-left">Thời gian</th>
                <th className="px-6 py-4 w-[16%] text-left">
                  Người kiểm duyệt
                </th>
                <th className="px-6 py-4 w-[12%] text-left">Loại nội dung</th>
                <th className="px-6 py-4 w-[20%] text-left">ID nội dung</th>
                <th className="px-6 py-4 w-[12%] text-center">Hành động</th>
                <th className="px-6 py-4 w-[24%] text-left">Ghi chú</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-gray-700">
              {logs.map((log) => (
                <tr key={log._id} className="hover:bg-gray-800">
                  {/* Time */}
                  <td className="px-6 py-4 text-gray-400">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>

                  {/* Moderator */}
                  <td className="px-6 py-4 text-gray-200">
                    {log.moderator?.name || "Ẩn danh"}
                  </td>

                  {/* Type */}
                  <td className="px-6 py-4">
                    <span className="px-2 py-1 rounded-md text-xs bg-gray-700 text-gray-200">
                      {log.targetType}
                    </span>
                  </td>

                  {/* Target ID */}
                  <td className="px-6 py-4 font-mono text-xs text-gray-300 truncate">
                    {log.targetId}
                  </td>

                  {/* Action */}
                  <td className="px-6 py-4 text-center">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-medium ${
                        log.action === "approve"
                          ? "bg-green-500/10 text-green-400"
                          : "bg-red-500/10 text-red-400"
                      }`}
                    >
                      {log.action === "approve" ? "Đã duyệt" : "Đã xoá"}
                    </span>
                  </td>

                  {/* Reason */}
                  <td className="px-6 py-4 text-gray-300 italic">
                    {log.reason || "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default ModerationLogs;
