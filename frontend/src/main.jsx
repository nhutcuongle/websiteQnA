import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { SocketProvider } from "./context/SocketContext";
import { WebRTCProvider } from "./context/WebRTCContext"; // 👈 thêm dòng này
import "./index.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <BrowserRouter>
    <AuthProvider>
      <SocketProvider>
        <WebRTCProvider> {/* 👈 bọc App */}
          <App />
        </WebRTCProvider>
      </SocketProvider>
    </AuthProvider>
  </BrowserRouter>
);
