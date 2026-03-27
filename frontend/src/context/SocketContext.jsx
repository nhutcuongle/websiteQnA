import { createContext, useContext, useEffect } from "react";
import socket from "../socket";
import { useAuth } from "./AuthContext";

export const SocketContext = createContext();

export function SocketProvider({ children }) {
  const { isAuthenticated, user } = useAuth(); // 👈 LẤY USER

  useEffect(() => {
    if (isAuthenticated) {
      socket.connect();

      // 🔥🔥🔥 QUAN TRỌNG NHẤT: JOIN USER ROOM
      if (user?._id) {
        socket.emit("join", user._id);
        console.log("✅ socket joined user room:", user._id);
      }
    } else {
      socket.disconnect();
    }

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated, user?._id]);

  return (
    <SocketContext.Provider value={{ socket }}>
      {children}
    </SocketContext.Provider>
  );
}

export const useSocket = () => useContext(SocketContext);
