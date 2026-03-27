import React, { useState, useEffect } from "react";
import LiveHeader from "./LiveHeader";
import LiveEndButton from "./LiveEndButton";
import LivePlayer from "./LivePlayer";
import LiveChat from "./LiveChat";

export default function LiveDetailLayout({
  stream,
  viewers,
  remoteStreams,
  isHost,
  onEnd,
}) {
  const [totalLikes, setTotalLikes] = useState(0);
  const [liveViewers, setLiveViewers] = useState(viewers || 0);

  useEffect(() => {
    console.log("[LiveDetailLayout] Mounted");
    return () => console.log("[LiveDetailLayout] Unmounted");
  }, []);

  useEffect(() => {
    console.log("[LiveDetailLayout] Stream changed:", stream?._id);
  }, [stream?._id]);

  useEffect(() => {
    console.log("[LiveDetailLayout] totalLikes updated:", totalLikes);
  }, [totalLikes]);

  useEffect(() => {
    console.log("[LiveDetailLayout] liveViewers updated:", liveViewers);
  }, [liveViewers]);

  return (
    <main className="flex h-screen bg-black text-white overflow-hidden">
      <section className="flex-1 relative flex justify-center items-center">
        <LivePlayer stream={stream} remoteStreams={remoteStreams} />
        <LiveHeader
          host={stream.host}
          viewers={liveViewers}
          totalLikes={totalLikes}
        />
        <LiveEndButton isHost={isHost} status={stream.status} onEnd={onEnd} />
      </section>

      <aside className="w-[380px] bg-[#161823] border-l border-gray-800 flex flex-col">
        {stream?._id && (
          <LiveChat
            key={stream._id} // chỉ remount khi stream thay đổi
            streamId={stream._id}
            setTotalLikes={setTotalLikes}
            setLiveViewers={setLiveViewers}
          />
        )}
      </aside>
    </main>
  );
}
