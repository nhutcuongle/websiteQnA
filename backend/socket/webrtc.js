export default function initWebRTC(io) {
  io.on("connection", (socket) => {
    console.log("✅ User connected for WebRTC:", socket.id);

    // Khi join phòng livestream WebRTC
    socket.on("join_webrtc_room", (roomId) => {
      socket.join(`webrtc_${roomId}`);
      console.log(`User ${socket.id} joined WebRTC room ${roomId}`);
      socket.to(`webrtc_${roomId}`).emit("user_joined", socket.id);
    });

    // Gửi offer
    socket.on("webrtc_offer", ({ roomId, offer, to }) => {
      io.to(to).emit("webrtc_offer", { from: socket.id, offer });
    });

    // Gửi answer
    socket.on("webrtc_answer", ({ roomId, answer, to }) => {
      io.to(to).emit("webrtc_answer", { from: socket.id, answer });
    });

    socket.on("webcam_stream_started", (data) => {
      io.emit("webcam_stream_started", {
        _id: data._id,
        streamKey: data.streamKey,
        title: "Livestream Webcam",
        sourceMode: "webcam",
      });
    });

    // Gửi ICE candidate
    socket.on("webrtc_ice_candidate", ({ roomId, candidate, to }) => {
      io.to(to).emit("webrtc_ice_candidate", { from: socket.id, candidate });
    });

    socket.on("leave_webrtc_room", (roomId) => {
      socket.leave(`webrtc_${roomId}`);
      socket.to(`webrtc_${roomId}`).emit("user_left", socket.id);
      console.log(`User ${socket.id} left WebRTC room ${roomId}`);
    });

    socket.on("disconnect", () => {
      console.log("❌ User disconnected from WebRTC:", socket.id);
    });
  });
}
