import React, {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
} from "react";
import { useSocket } from "./SocketContext";

const WebRTCContext = createContext();

export const WebRTCProvider = ({ children }) => {
  const { socket } = useSocket();
  const localStream = useRef(null);
  const pcs = useRef({});
  const [remoteStreams, setRemoteStreams] = useState([]);
  const [localStreamReady, setLocalStreamReady] = useState(false);
  const currentRoomIdRef = useRef(null);

  // -----------------------
  // Init local media
  const initLocalStream = useCallback(async () => {
    if (localStream.current) return localStream.current;

    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: true,
        audio: true,
      });
      localStream.current = s;
      setLocalStreamReady(true);
      return s;
    } catch (err) {
      return null;
    }
  }, []);

  // -----------------------
  // Create peer connection
  const createPeerConnection = useCallback(
    (peerId, roomId) => {
      if (pcs.current[peerId]) return pcs.current[peerId];

      const pc = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });

      if (localStream.current) {
        localStream.current.getTracks().forEach((t) => {
          try {
            pc.addTrack(t, localStream.current);
          } catch {}
        });
      }

      pc.onnegotiationneeded = async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          socket?.emit("webrtc_offer", {
            roomId,
            offer: pc.localDescription,
            to: peerId,
          });
        } catch {}
      };

      pc.ontrack = (event) => {
        const incoming = event.streams[0];
        setRemoteStreams((prev) => {
          const others = prev.filter((s) => s.id !== peerId);
          return [...others, { id: peerId, stream: incoming }];
        });
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          socket?.emit("webrtc_ice_candidate", {
            roomId,
            candidate: event.candidate,
            to: peerId,
          });
        }
      };

      pcs.current[peerId] = pc;
      return pc;
    },
    [socket]
  );

  // -----------------------
  const createOffer = useCallback(
    async (peerId, roomId) => {
      const pc = createPeerConnection(peerId, roomId);
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        socket?.emit("webrtc_offer", {
          roomId,
          offer: pc.localDescription,
          to: peerId,
        });
      } catch {}
    },
    [createPeerConnection, socket]
  );

  // -----------------------
  const joinRoom = useCallback(
    async (roomId, isHost = false) => {
      if (!socket) return;

      if (isHost) {
        await initLocalStream();
      }
      currentRoomIdRef.current = roomId;
      socket.emit("join_webrtc_room", roomId);
    },
    [socket, initLocalStream]
  );

  // -----------------------
  const leaveRoom = useCallback(
    (roomId) => {
      Object.values(pcs.current).forEach((pc) => {
        try {
          pc.close();
        } catch {}
      });

      pcs.current = {};
      setRemoteStreams([]);
      currentRoomIdRef.current = null;

      socket?.emit("leave_webrtc_room", roomId);
    },
    [socket]
  );

  // -----------------------
  const stopLocalStream = useCallback(async () => {
    if (localStream.current) {
      localStream.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });

      localStream.current = null;
      setLocalStreamReady(false);
    }

    for (const pc of Object.values(pcs.current)) {
      try {
        pc.close();
      } catch {}
    }

    pcs.current = {};
    setRemoteStreams([]);

    await new Promise((r) => setTimeout(r, 100));
  }, []);

  const startWebRTCStream = useCallback(async () => {
    if (!localStream.current) {
      await initLocalStream();
    }
    return localStream.current;
  }, [initLocalStream]);

  // -----------------------
  // socket listeners
  useEffect(() => {
    if (!socket) return;

    const handleUserJoined = async (peerId) => {
      if (!currentRoomIdRef.current) return;
      if (localStream.current) {
        await createOffer(peerId, currentRoomIdRef.current);
      }
    };

    const handleWebRTCOffer = async ({ from, offer }) => {
      if (!currentRoomIdRef.current) return;

      const pc = createPeerConnection(from, currentRoomIdRef.current);
      try {
        await pc.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);

        socket.emit("webrtc_answer", {
          roomId: currentRoomIdRef.current,
          answer: pc.localDescription,
          to: from,
        });
      } catch {}
    };

    const handleWebRTCAnswer = async ({ from, answer }) => {
      const pc = pcs.current[from];
      if (pc) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(answer));
        } catch {}
      }
    };

    const handleICECandidate = ({ from, candidate }) => {
      const pc = pcs.current[from];
      if (pc && candidate) {
        pc.addIceCandidate(new RTCIceCandidate(candidate)).catch(() => {});
      }
    };

    const handleUserLeft = (peerId) => {
      const pc = pcs.current[peerId];
      if (pc) {
        try {
          pc.close();
        } catch {}
        delete pcs.current[peerId];
      }
      setRemoteStreams((prev) => prev.filter((s) => s.id !== peerId));
    };

    socket.on("user_joined", handleUserJoined);
    socket.on("webrtc_offer", handleWebRTCOffer);
    socket.on("webrtc_answer", handleWebRTCAnswer);
    socket.on("webrtc_ice_candidate", handleICECandidate);
    socket.on("user_left", handleUserLeft);

    return () => {
      socket.off("user_joined", handleUserJoined);
      socket.off("webrtc_offer", handleWebRTCOffer);
      socket.off("webrtc_answer", handleWebRTCAnswer);
      socket.off("webrtc_ice_candidate", handleICECandidate);
      socket.off("user_left", handleUserLeft);
    };
  }, [socket, createOffer, createPeerConnection]);

  return (
    <WebRTCContext.Provider
      value={{
        localStream,
        remoteStreams,
        leaveRoom,
        joinRoom,
        localStreamReady,
        stopLocalStream,
        startWebRTCStream,
      }}
    >
      {children}
    </WebRTCContext.Provider>
  );
};

export const useWebRTC = () => useContext(WebRTCContext);
