export default function RtmpInfo({ streamInfo }) {
  return (
    <div className="mb-4">
      <p className="text-sm font-semibold">RTMP URL:</p>
      <code className="block p-2 bg-gray-100 rounded">rtmp://localhost:1935/live</code>
      <p className="mt-2 text-sm font-semibold">Stream Key:</p>
      <code className="block p-2 bg-gray-100 rounded">{streamInfo.streamKey}</code>
    </div>
  );
}
