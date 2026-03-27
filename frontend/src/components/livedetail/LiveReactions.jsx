
import React, { useEffect, useState } from "react";
import reactionService from "../../services/reactionService";
import { useSocket } from "../../context/SocketContext";

export default function LiveReactions({ streamId }) {
  const { socket } = useSocket();

  const [reactions, setReactions] = useState([]);

  useEffect(() => {
    if (!socket) return;

    const handleNewReaction = (r) => {
      if (r.streamId === streamId) {
        setReactions((prev) => [...prev, r]);
      }
    };

    socket.on("new_reaction", handleNewReaction);

    return () => {
      socket.off("new_reaction", handleNewReaction);
    };
  }, [socket, streamId]);

  async function react(type) {
    if (!socket) return;

    const r = await reactionService.sendReaction(streamId, type);
    socket.emit("send_reaction", r);
  }

  return (
    <div className="flex flex-col items-center gap-4 relative">
      {/* Reaction buttons */}
      <button onClick={() => react("heart")} className="text-4xl">
        ❤️
      </button>
      <button onClick={() => react("haha")} className="text-4xl">
        😂
      </button>
      <button onClick={() => react("like")} className="text-4xl">
        👍
      </button>

      {/* Floating reaction bubbles */}
      <div className="absolute bottom-0 right-0 space-y-1 pointer-events-none">
        {reactions.slice(-10).map((r, i) => (
          <div key={i} className="animate-bounce text-3xl">
            {r.type === "heart" ? "❤️" : r.type === "haha" ? "😂" : "👍"}
          </div>
        ))}
      </div>
    </div>
  );
}
