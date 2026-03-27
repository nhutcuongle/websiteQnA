export default function MessengerHeader({ boxType, setBoxType }) {
  return (
    <div className="flex justify-between items-center px-4 py-3 border-b">
      <h2 className="text-lg font-semibold">
        {boxType === "main" ? "Hộp thư chính" : "Tin nhắn chờ"}
      </h2>
      <button
        onClick={() => setBoxType(boxType === "main" ? "requests" : "main")}
        className="text-sm text-blue-600 hover:underline"
      >
        {boxType === "main" ? "Xem tin chờ" : "Quay lại"}
      </button>
    </div>
  );
}
