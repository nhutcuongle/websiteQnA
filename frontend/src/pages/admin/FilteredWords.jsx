import { useEffect, useState } from "react";
import axios from "../../utils/api";
import { useAuth } from "../../context/AuthContext";

const FilteredWords = () => {
  const { token } = useAuth();
  const [textWords, setTextWords] = useState([]);
  const [hashtagWords, setHashtagWords] = useState([]);
  const [newTextWord, setNewTextWord] = useState("");
  const [newHashtag, setNewHashtag] = useState("");

  useEffect(() => {
    fetchWords();
  }, []);

  const fetchWords = async () => {
    const res = await axios.get("/filtered-words", {
      headers: { Authorization: `Bearer ${token}` },
    });
    setTextWords(res.data.filter((w) => w.type !== "hashtag"));
    setHashtagWords(res.data.filter((w) => w.type === "hashtag"));
  };

  const handleAdd = async (type) => {
    const word = type === "hashtag" ? newHashtag : newTextWord;
    if (!word.trim()) return;

    const res = await axios.post(
      "/filtered-words",
      { word, type },
      { headers: { Authorization: `Bearer ${token}` } }
    );

    if (type === "hashtag") {
      setHashtagWords((p) => [...p, res.data.word]);
      setNewHashtag("");
    } else {
      setTextWords((p) => [...p, res.data.word]);
      setNewTextWord("");
    }
  };

  const handleDelete = async (id, type) => {
    await axios.delete(`/filtered-words/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (type === "hashtag") {
      setHashtagWords((p) => p.filter((w) => w._id !== id));
    } else {
      setTextWords((p) => p.filter((w) => w._id !== id));
    }
  };

  return (
    <div className="p-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="mb-10 border-b pb-6">
        <h1 className="text-2xl font-semibold text-gray-100">Quản lý từ cấm</h1>
        <p className="text-sm text-gray-400 mt-1">
          Kiểm soát từ ngữ và hashtag bị hạn chế
        </p>
      </div>

      {/* GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
        <WordCard
          title="Từ cấm nội dung"
          value={newTextWord}
          onChange={setNewTextWord}
          onAdd={() => handleAdd("text")}
          words={textWords}
          onDelete={(id) => handleDelete(id, "text")}
        />

        <WordCard
          title="Hashtag bị cấm"
          value={newHashtag}
          onChange={setNewHashtag}
          onAdd={() => handleAdd("hashtag")}
          words={hashtagWords}
          onDelete={(id) => handleDelete(id, "hashtag")}
          prefix="#"
        />
      </div>
    </div>
  );
};

/* ===== Card ===== */

const WordCard = ({
  title,
  value,
  onChange,
  onAdd,
  words,
  onDelete,
  prefix = "",
}) => (
  <section className="bg-white/5 border border-gray-700 rounded-2xl p-6">
    <h2 className="text-lg font-semibold text-gray-100 mb-4">{title}</h2>

    {/* Input */}
    <div className="flex gap-3 mb-6">
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Nhập..."
        className="flex-1 px-4 py-2 rounded-lg bg-gray-800 border border-gray-600 text-sm text-gray-100"
      />
      <button
        onClick={onAdd}
        className="px-4 py-2 text-sm rounded-md border border-gray-500 text-gray-200 hover:bg-gray-700"
      >
        Thêm
      </button>
    </div>

    {/* Table */}
    <div className="overflow-hidden rounded-xl border border-gray-700">
      <table className="min-w-full text-sm table-fixed">
        <thead className="bg-gray-800 text-gray-400 uppercase text-xs">
          <tr>
            <th className="px-5 py-3 w-[70%] text-left">Từ / Hashtag</th>
            <th className="px-5 py-3 w-[30%] text-right">Hành động</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-700">
          {words.map((w) => (
            <tr key={w._id} className="hover:bg-gray-800">
              <td className="px-5 py-3 truncate">
                {prefix}
                {w.word}
              </td>
              <td className="px-5 py-3 text-right">
                <button
                  onClick={() => onDelete(w._id)}
                  className="px-3 py-1 text-xs rounded-md border border-red-500 text-red-400 hover:bg-red-500/10"
                >
                  Xoá
                </button>
              </td>
            </tr>
          ))}

          {words.length === 0 && (
            <tr>
              <td colSpan="2" className="px-5 py-10 text-center text-gray-500">
                Chưa có dữ liệu
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </section>
);

export default FilteredWords;
