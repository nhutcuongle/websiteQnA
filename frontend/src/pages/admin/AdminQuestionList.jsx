import React, { useEffect, useState } from "react";
import axios from "../../utils/api";
import { useAuth } from "../../context/AuthContext";
import { toast } from "react-hot-toast";

function AdminQuestionList() {
  const [questions, setQuestions] = useState([]);
  const [expandedIds, setExpandedIds] = useState([]);
  const [loading, setLoading] = useState(false);
  const { token } = useAuth();

  const fetchQuestions = async () => {
    try {
      setLoading(true);
      const res = await axios.get("/admin/questions", {
        headers: { Authorization: `Bearer ${token}` },
      });
      setQuestions(res.data);
    } catch {
      toast.error("Không thể tải bài viết");
    } finally {
      setLoading(false);
    }
  };

  const toggleExpand = (id) => {
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleHidden = async (id, current) => {
    await axios.patch(
      `/admin/questions/${id}`,
      { isHidden: !current },
      { headers: { Authorization: `Bearer ${token}` } }
    );
    fetchQuestions();
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Xoá bài viết này?")) return;
    await axios.delete(`/admin/questions/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    fetchQuestions();
  };

  useEffect(() => {
    fetchQuestions();
  }, []);

  return (
    <div className="p-8 max-w-7xl mx-auto">
      <div className="mb-8 border-b pb-6">
        <h1 className="text-2xl font-semibold text-gray-900">
          Quản lý bài viết
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Kiểm duyệt nội dung người dùng
        </p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <table className="min-w-full text-sm table-fixed">
          <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
            <tr>
              <th className="px-6 py-4 w-[15%] text-left">Người đăng</th>
              <th className="px-6 py-4 w-[20%] text-left">Tiêu đề</th>
              <th className="px-6 py-4 w-[30%] text-left">Nội dung</th>
              <th className="px-6 py-4 w-[15%] text-left">Hashtag</th>
              <th className="px-6 py-4 w-[10%] text-center">Trạng thái</th>
              <th className="px-6 py-4 w-[10%] text-right">Hành động</th>
            </tr>
          </thead>

          <tbody className="divide-y">
            {loading && (
              <tr>
                <td colSpan="6" className="py-16 text-center text-gray-400">
                  Đang tải…
                </td>
              </tr>
            )}

            {!loading &&
              questions.map((q) => {
                const expanded = expandedIds.includes(q._id);
                const tags = expanded ? q.hashtags : q.hashtags?.slice(0, 3);

                return (
                  <tr key={q._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 font-medium">
                      {q.author?.username || "Ẩn danh"}
                    </td>

                    <td className="px-6 py-4 font-semibold">{q.title}</td>

                    <td className="px-6 py-4 align-top">
                      <div className="line-clamp-2 leading-relaxed">
                        {q.content}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {tags?.map((t) => (
                          <span
                            key={t._id}
                            className="px-2 py-0.5 rounded-md text-xs bg-gray-100"
                          >
                            #{t.name}
                          </span>
                        ))}
                        {q.hashtags?.length > 3 && (
                          <button
                            onClick={() => toggleExpand(q._id)}
                            className="text-xs text-gray-400 ml-1"
                          >
                            …
                          </button>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <span
                        className={`px-3 py-1 rounded-full text-xs ${
                          q.isHidden
                            ? "bg-red-50 text-red-600"
                            : "bg-green-50 text-green-600"
                        }`}
                      >
                        {q.isHidden ? "Ẩn" : "Hiển thị"}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex gap-2">
                        <ActionBtn
                          label={q.isHidden ? "Hiện" : "Ẩn"}
                          onClick={() => toggleHidden(q._id, q.isHidden)}
                        />
                        <ActionBtn
                          danger
                          label="Xoá"
                          onClick={() => handleDelete(q._id)}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const ActionBtn = ({ label, onClick, danger }) => (
  <button
    onClick={onClick}
    className={`px-3 py-1 text-xs rounded-md border ${
      danger
        ? "border-red-200 text-red-600 hover:bg-red-50"
        : "border-gray-300 text-gray-700 hover:bg-gray-100"
    }`}
  >
    {label}
  </button>
);

export default AdminQuestionList;
