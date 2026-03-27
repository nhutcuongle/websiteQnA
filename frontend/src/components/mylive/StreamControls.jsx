export default function StreamControls({ isLive, startStream, onLive }) {
  return !isLive ? (
    <button
      className="w-full p-2 bg-green-500 text-white rounded"
      onClick={async () => {
        try {
          const startedStream = await startStream();
          if (startedStream && onLive) onLive(startedStream);
        } catch (err) {}
      }}
    >
      Phát trực tiếp
    </button>
  ) : null; // Khi live, không hiển thị nút ở đây nữa
}
