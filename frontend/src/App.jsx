import { useState } from "react";
import { useAuth } from "./context/AuthContext";
import AppRouter from "./router/AppRouter";
import Sidebar from "./components/Sidebar";
import { Toaster } from "react-hot-toast";
import FloatingHeaderButtons from "./components/FloatingHeaderButtons";

function App() {
  const { loading } = useAuth();

  // State điều khiển UI layout
  const [hideFloatingButtons, setHideFloatingButtons] = useState(false);
  const [hideSidebar, setHideSidebar] = useState(false); // ✅ THÊM

  if (loading) {
    return <p className="text-center p-10">Đang tải...</p>;
  }

  return (
    <div className="flex h-screen overflow-hidden">
      <Toaster position="top-center" reverseOrder={false} />

      {/* Sidebar */}
      {!hideSidebar && <Sidebar />}

      {/* Main content */}
      <div className="flex-1 overflow-y-auto bg-gray-50">
        <AppRouter
          setHideFloatingButtons={setHideFloatingButtons}
          setHideSidebar={setHideSidebar} // ✅ TRUYỀN XUỐNG ROUTER
        />
      </div>

      {/* Floating buttons */}
      {!hideFloatingButtons && <FloatingHeaderButtons />}
    </div>
  );
}

export default App;
