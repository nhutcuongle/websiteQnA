
// import React, { useEffect, useState } from "react";
// import { useParams, useNavigate } from "react-router-dom";
// import streamService from "../services/streamService";
// import LivePlayer from "../components/livestream/LivePlayer";
// import LiveChat from "../components/livestream/LiveChat";
// import LiveReactions from "../components/livestream/LiveReactions";
// import { useSocket } from "../context/SocketContext";
// import { useWebRTC } from "../context/WebRTCContext";
// import { useAuth } from "../context/AuthContext";

// export default function LiveDetailPage({
//   setHideFloatingButtons,
//   setHideSidebar,
// }) {
//   const { streamId } = useParams();
//   const navigate = useNavigate();
//   const [stream, setStream] = useState(null);
//   const [viewers, setViewers] = useState(0);
//   const { socket } = useSocket();
//   const {
//     remoteStreams,
//     localStreamReady,
//     joinRoom,
//     leaveRoom,
//     stopLocalStream,
//     startWebRTCStream,
//   } = useWebRTC();
//   const { user } = useAuth();
//   const isHost = stream?.host?._id === user?._id;

//   // Ẩn/hiện floating buttons & sidebar
//   useEffect(() => {
//     console.log("[LiveDetailPage] mounting, hiding UI elements");
//     setHideFloatingButtons?.(true);
//     setHideSidebar?.(true);
//     return () => {
//       console.log("[LiveDetailPage] unmounting, restoring UI elements");
//       setHideFloatingButtons?.(false);
//       setHideSidebar?.(false);
//     };
//   }, [setHideFloatingButtons, setHideSidebar]);

//   // Preload localStream cho host để không bị loading lâu
//   useEffect(() => {
//     if (isHost && !localStreamReady) {
//       console.log(
//         "[LiveDetailPage] host detected, starting localStream preload"
//       );
//       startWebRTCStream();
//     }
//   }, [isHost, localStreamReady, startWebRTCStream]);

//   // Load livestream detail & join room
//   useEffect(() => {
//     let mounted = true;

//     async function loadDetail() {
//       try {
//         console.log("[LiveDetailPage] loading stream detail for", streamId);
//         const data = await streamService.getStreamById(streamId);
//         if (!mounted) return;

//         setStream(data);
//         setViewers(data.viewers || 0);
//         console.log("[LiveDetailPage] stream loaded:", data);

//         if (data.status === "ended") {
//           console.log("[LiveDetailPage] stream already ended, navigating");
//           navigate(`/live-ended/${streamId}`, { state: { stream: data } });
//         } else {
//           console.log("[LiveDetailPage] joining WebRTC room");
//           joinRoom(streamId, isHost);
//         }
//       } catch (err) {
//         console.error("[LiveDetailPage] loadDetail error:", err);
//       }
//     }

//     loadDetail();

//     if (!socket) return;
//     console.log("[LiveDetailPage] emitting join_stream", streamId);
//     socket.emit("join_stream", streamId);

//     return () => {
//       mounted = false;
//       console.log(
//         "[LiveDetailPage] cleanup: leaving stream and room",
//         streamId
//       );
//       socket.emit("leave_stream", streamId);
//       leaveRoom(streamId);
//     };
//   }, [socket, streamId, joinRoom, leaveRoom, isHost, navigate]);

//   // Stream ended listener
//   useEffect(() => {
//     if (!socket) return;
//     const handleStreamEnded = (endedStream) => {
//       if (endedStream._id === streamId) {
//         console.log(
//           "[LiveDetailPage] stream ended event received:",
//           endedStream
//         );
//         navigate(`/live-ended/${streamId}`, { state: { stream: endedStream } });
//       }
//     };
//     socket.on("stream_ended", handleStreamEnded);
//     return () => socket.off("stream_ended", handleStreamEnded);
//   }, [socket, streamId, navigate]);

//   // Viewer count listener
//   useEffect(() => {
//     if (!socket) return;
//     const handleViewerUpdate = ({ streamId: updatedId, viewers }) => {
//       if (updatedId === streamId) {
//         console.log("[LiveDetailPage] viewer count updated:", viewers);
//         setViewers(viewers);
//       }
//     };
//     socket.on("viewer_update", handleViewerUpdate);
//     return () => socket.off("viewer_update", handleViewerUpdate);
//   }, [socket, streamId]);

//   // Debug log
//   console.log("[LiveDetailPage] stream:", stream);
//   console.log("[LiveDetailPage] isHost:", isHost);
//   console.log("[LiveDetailPage] localStreamReady:", localStreamReady);
//   console.log("[LiveDetailPage] remoteStreams:", remoteStreams);

//   // Chờ stream & localStreamReady (chỉ host)
//   // Chỉ chờ stream load, không chờ localStreamReady
//   const waitingForStream = !stream;

//   if (waitingForStream) {
//     console.log("[LiveDetailPage] waiting for stream, rendering loading...");
//     return <div className="p-10 text-center text-white">Đang tải…</div>;
//   }

//   if (waitingForStream) {
//     console.log(
//       "[LiveDetailPage] waiting for stream or localStreamReady, rendering loading..."
//     );
//     return <div className="p-10 text-center text-white">Đang tải…</div>;
//   }

//   return (
//     <main className="flex h-screen bg-black text-white overflow-hidden">
//       <section className="flex-1 relative flex flex-col justify-center items-center bg-black">
//         <LivePlayer stream={stream} remoteStreams={remoteStreams} />

//         <header className="absolute top-4 left-4 flex items-center gap-3 bg-black bg-opacity-50 p-2 rounded-lg">
//           <img
//             src={stream.host?.avatar || "/avatar.png"}
//             className="w-12 h-12 rounded-full"
//             alt="host avatar"
//           />
//           <div className="flex flex-col">
//             <h3 className="font-semibold">{stream.host?.username}</h3>
//             <p className="text-sm opacity-70">{viewers} đang xem</p>
//           </div>
//         </header>

//         {isHost && stream.status === "live" && (
//           <button
//             className="absolute top-4 right-4 p-2 bg-red-500 text-white rounded-lg z-50"
//             onClick={async () => {
//               try {
//                 console.log("[LiveDetailPage] host ending stream:", stream._id);
//                 const endedStream = await streamService.endStream(stream._id);

//                 await stopLocalStream(); // 🔥 FIRE THIS FIRST
//                 console.log("[LiveDetailPage] local stream stopped");

//                 setStream(endedStream);

//                 navigate(`/live-ended/${streamId}`, {
//                   state: { stream: endedStream, isHost: true },
//                 });

//                 socket?.emit("stream_ended", endedStream);
//               } catch (err) {
//                 console.error("[LiveDetailPage] endStream error:", err);
//               }
//             }}
//           >
//             Kết thúc livestream
//           </button>
//         )}

//         <aside className="absolute bottom-10 right-6">
//           <LiveReactions streamId={streamId} />
//         </aside>
//       </section>

//       <aside className="w-[380px] bg-[#161823] border-l border-gray-800 flex flex-col">
//         <LiveChat streamId={streamId} />
//       </aside>
//     </main>
//   );
// }

// pages/LiveDetailPage.jsx
import { useParams } from "react-router-dom";
import { useEffect } from "react";
import LiveDetailLayout from "../components/livedetail/LiveDetailLayout";
import useLiveDetail from "../components/livedetail/useLiveDetail";

export default function LiveDetailPage({ setHideFloatingButtons, setHideSidebar }) {
  const { streamId } = useParams();

  const {
    stream,
    viewers,
    isHost,
    remoteStreams,
    endStream,
  } = useLiveDetail(streamId);

  // hide UI
  useEffect(() => {
    setHideFloatingButtons?.(true);
    setHideSidebar?.(true);
    return () => {
      setHideFloatingButtons?.(false);
      setHideSidebar?.(false);
    };
  }, []);

  if (!stream)
    return <div className="p-10 text-center text-white">Đang tải…</div>;

  return (
    <LiveDetailLayout
      stream={stream}
      viewers={viewers}
      remoteStreams={remoteStreams}
      isHost={isHost}
      onEnd={endStream}
    />
  );
}
