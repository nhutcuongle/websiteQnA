export default function LiveInfoPanel({ streamInfo, setStreamInfo }) {
  const handleChange = (field, value) => {
    setStreamInfo((prev) => ({ ...prev, [field]: value }));
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-semibold">Thông tin livestream</h2>

      <div>
        <label className="block mb-1 text-sm font-medium">Tiêu đề</label>
        <input
          type="text"
          value={streamInfo?.title || ""}
          onChange={(e) => handleChange("title", e.target.value)}
          className="w-full p-2 border rounded"
          placeholder="Nhập tiêu đề livestream..."
        />
      </div>

      <div>
        <label className="block mb-1 text-sm font-medium">Mô tả</label>
        <textarea
          value={streamInfo?.description || ""}
          onChange={(e) => handleChange("description", e.target.value)}
          className="w-full p-2 border rounded"
          placeholder="Nhập mô tả..."
        />
      </div>

      {/* Các thông tin khác: tag, share, privacy */}
      <div>
        <label className="block mb-1 text-sm font-medium">Chia sẻ lên tin</label>
        <input
          type="checkbox"
          checked={streamInfo?.shareStory || false}
          onChange={(e) => handleChange("shareStory", e.target.checked)}
        />  
      </div>
    </div>
  );
}
