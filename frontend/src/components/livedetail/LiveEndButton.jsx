// components/livedetail/LiveEndButton.jsx
export default function LiveEndButton({ isHost, status, onEnd }) {
  if (!isHost || status !== "live") return null;

  return (
    <button
      className="absolute top-4 right-4 p-2 bg-red-500 rounded-lg z-50"
      onClick={onEnd}
    >
      Kết thúc livestream
    </button>
  );
}
