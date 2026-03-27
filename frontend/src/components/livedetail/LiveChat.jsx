import React, { useEffect, useState } from "react";
import streamCommentService from "../../services/streamCommentService";
import reactionService from "../../services/reactionService";
import { useSocket } from "../../context/SocketContext";

export default function LiveChat({ streamId, setTotalLikes, setLiveViewers }) {
  const { socket } = useSocket();

  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [flyingHearts, setFlyingHearts] = useState([]);

  useEffect(() => {
    loadComments();
    if (!socket) return;

    socket.emit("join_stream", streamId);

    // Sync tổng likes khi join stream
    socket.on("sync_total_likes", ({ totalLikes }) => {
      if (setTotalLikes) setTotalLikes(totalLikes);
    });

    // Update viewers realtime
    socket.on("viewer_update", ({ viewers }) => {
      if (setLiveViewers) setLiveViewers(viewers);
    });

    // Comment mới
    const handleNewComment = (cmt) => {
      cmt.streamId = cmt.streamId || streamId;
      setMessages((prev) => [...prev, cmt]);
    };

    // Reaction animation
    const handleNewReactionAnimation = () => spawnFlyingHeart();

    // Reaction batch
    const handleNewReactionBatch = ({ increment }) => {
      if (setTotalLikes) setTotalLikes((prev) => prev + increment);
      for (let i = 0; i < Math.min(increment, 10); i++) {
        setTimeout(() => spawnFlyingHeart(), i * 100);
      }
    };

    socket.on("new_stream_comment", handleNewComment);
    socket.on("new_reaction_animation", handleNewReactionAnimation);
    socket.on("new_reaction_batch", handleNewReactionBatch);

    return () => {
      socket.emit("leave_stream", streamId);
      socket.off("new_stream_comment", handleNewComment);
      socket.off("new_reaction_animation", handleNewReactionAnimation);
      socket.off("new_reaction_batch", handleNewReactionBatch);
      socket.off("sync_total_likes");
      socket.off("viewer_update");
    };
  }, [socket, streamId, setTotalLikes, setLiveViewers]);

  async function loadComments() {
    const data = await streamCommentService.getComments(streamId);
    setMessages(data);
  }

  async function sendMessage(e) {
    e.preventDefault();
    if (!text.trim()) return;

    const newCmt = await streamCommentService.addComment(streamId, text);
    socket.emit("send_stream_comment", { ...newCmt, streamId });
    setText("");
  }

  async function sendHeart() {
    const r = await reactionService.sendReaction(streamId, "like");
    socket.emit("send_reaction", { ...r, streamId, clickedBy: socket.id });

    if (setTotalLikes) setTotalLikes((prev) => prev + 1);
    spawnFlyingHeart();
  }

  function spawnFlyingHeart() {
    const id = Date.now() + Math.random();
    setFlyingHearts((prev) => [...prev, id]);
    setTimeout(() => {
      setFlyingHearts((prev) => prev.filter((x) => x !== id));
    }, 2000);
  }

  return (
    <div className="relative flex flex-col h-full bg-black/50 backdrop-blur-lg">
      <div className="flex-1 overflow-y-auto p-4 space-y-2">
        {messages.map((m) => (
          <div key={m._id || m.id} className="text-sm">
            <b className="text-red-400">{m.user?.username}: </b>
            {m.text}
          </div>
        ))}
      </div>

      <form
        onSubmit={sendMessage}
        className="p-3 border-t border-gray-700 flex items-center gap-2"
      >
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Thêm bình luận..."
          className="flex-1 bg-[#222] text-white px-3 py-2 rounded-lg"
        />
        <button
          type="button"
          onClick={sendHeart}
          className="text-3xl hover:scale-125 transition"
        >
          ❤️
        </button>
      </form>

      <div className="pointer-events-none absolute bottom-16 right-6">
        {flyingHearts.map((id) => (
          <div key={id} className="text-3xl animate-fly-heart">
            ❤️
          </div>
        ))}
      </div>
    </div>
  );
}
