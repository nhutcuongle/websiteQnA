import { useEffect, useState } from "react";

const ITEMS_PER_PAGE = 5;

const ApprovePanel = () => {
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [questionPage, setQuestionPage] = useState(1);
  const [answerPage, setAnswerPage] = useState(1);

  useEffect(() => {
    fetchPendingItems();
  }, []);

  const fetchPendingItems = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem("token");
      const res = await fetch("http://localhost:5000/api/moderation/pending", {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setQuestions(data.questions || []);
      setAnswers(data.answers || []);
    } catch {
      console.error("Fetch pending items failed");
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (item, type) => {
    const token = localStorage.getItem("token");
    await fetch("http://localhost:5000/api/moderation/approve", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ targetType: type, targetId: item._id }),
    });

    if (type === "question") {
      setQuestions((prev) => prev.filter((q) => q._id !== item._id));
    } else {
      setAnswers((prev) => prev.filter((a) => a._id !== item._id));
    }
  };

  const handleDelete = async (item, type) => {
    const token = localStorage.getItem("token");
    await fetch("http://localhost:5000/api/moderation/delete", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ targetType: type, targetId: item._id }),
    });

    if (type === "question") {
      setQuestions((prev) => prev.filter((q) => q._id !== item._id));
    } else {
      setAnswers((prev) => prev.filter((a) => a._id !== item._id));
    }
  };

  const paginate = (items, page) =>
    items.slice((page - 1) * ITEMS_PER_PAGE, page * ITEMS_PER_PAGE);

  const totalQuestionPages = Math.ceil(questions.length / ITEMS_PER_PAGE);
  const totalAnswerPages = Math.ceil(answers.length / ITEMS_PER_PAGE);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-10">
      {/* Header */}
      <div className="border-b pb-6">
        <h1 className="text-2xl font-semibold text-gray-900">Duyệt nội dung</h1>
        <p className="text-sm text-gray-500 mt-1">
          Kiểm duyệt bài viết và trả lời trước khi hiển thị
        </p>
      </div>

      {loading ? (
        <p className="text-gray-400">Đang tải dữ liệu…</p>
      ) : (
        <>
          {/* ===== BÀI VIẾT ===== */}
          <section>
            <h2 className="text-lg font-semibold text-gray-800 mb-3">
              Bài viết chờ duyệt
            </h2>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
              <table className="min-w-full text-sm table-fixed">
                <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-4 w-[20%] text-left">Tiêu đề</th>
                    <th className="px-6 py-4 w-[20%] text-left">Hashtag</th>
                    <th className="px-6 py-4 w-[30%] text-left">Nội dung</th>
                    <th className="px-6 py-4 w-[15%] text-left">Người đăng</th>
                    <th className="px-6 py-4 w-[15%] text-right">Hành động</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {paginate(questions, questionPage).map((q) => (
                    <tr key={q._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 font-medium text-gray-900 truncate">
                        {q.title}
                      </td>

                      <td className="px-6 py-4">
                        <div className="flex flex-wrap gap-1">
                          {q.hashtags?.map((tag) => (
                            <span
                              key={tag._id}
                              className="px-2 py-0.5 text-xs rounded-md bg-gray-100 text-gray-700"
                            >
                              #{tag.name}
                            </span>
                          ))}
                        </div>
                      </td>

                      <td className="px-6 py-4 align-top">
                        <div className="line-clamp-2 text-gray-600">
                          {q.content}
                        </div>
                      </td>

                      <td className="px-6 py-4 text-gray-700">
                        {q.author?.username || "Ẩn danh"}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex gap-2">
                          <ActionBtn
                            label="Duyệt"
                            onClick={() => handleApprove(q, "question")}
                          />
                          <ActionBtn
                            danger
                            label="Xoá"
                            onClick={() => handleDelete(q, "question")}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <Pagination
                page={questionPage}
                total={totalQuestionPages}
                onChange={setQuestionPage}
              />
            </div>
          </section>

          {/* ===== TRẢ LỜI ===== */}
          <section>
            <h2 className="text-lg font-semibold text-gray-800 mb-3">
              Trả lời chờ duyệt
            </h2>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
              <table className="min-w-full text-sm table-fixed">
                <thead className="bg-gray-50 text-gray-500 uppercase text-xs">
                  <tr>
                    <th className="px-6 py-4 w-[50%] text-left">Nội dung</th>
                    <th className="px-6 py-4 w-[20%] text-left">Người đăng</th>
                    <th className="px-6 py-4 w-[30%] text-right">Hành động</th>
                  </tr>
                </thead>

                <tbody className="divide-y">
                  {paginate(answers, answerPage).map((a) => (
                    <tr key={a._id} className="hover:bg-gray-50">
                      <td className="px-6 py-4">
                        <div className="line-clamp-2 text-gray-600">
                          {a.content}
                        </div>
                      </td>

                      <td className="px-6 py-4 text-gray-700">
                        {a.author?.username || "Ẩn danh"}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex gap-2">
                          <ActionBtn
                            label="Duyệt"
                            onClick={() => handleApprove(a, "answer")}
                          />
                          <ActionBtn
                            danger
                            label="Xoá"
                            onClick={() => handleDelete(a, "answer")}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <Pagination
                page={answerPage}
                total={totalAnswerPages}
                onChange={setAnswerPage}
              />
            </div>
          </section>
        </>
      )}
    </div>
  );
};

/* ===== Reusable components ===== */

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

const Pagination = ({ page, total, onChange }) => {
  if (total <= 1) return null;

  return (
    <div className="flex justify-center gap-2 py-4">
      {Array.from({ length: total }, (_, i) => (
        <button
          key={i}
          onClick={() => onChange(i + 1)}
          className={`px-3 py-1 text-sm rounded-md border ${
            page === i + 1
              ? "border-gray-800 text-gray-900"
              : "border-gray-300 text-gray-500 hover:bg-gray-100"
          }`}
        >
          {i + 1}
        </button>
      ))}
    </div>
  );
};

export default ApprovePanel;
