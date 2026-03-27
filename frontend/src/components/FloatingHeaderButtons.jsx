
import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Bell, Plus } from "lucide-react";
import { useNavigate } from "react-router-dom";
import NotificationsDropdown from "./NotificationsDropdown";

export default function FloatingHeaderButtons() {
  const { user, isAuthenticated, logout } = useAuth();
  const [showMenu, setShowMenu] = useState(false);
  const navigate = useNavigate();

  return (
   <div className="fixed top-2 right-2 z-50 flex items-center gap-2 bg-white/70 backdrop-blur-md px-2 py-1 rounded-full shadow border text-gray-700">
  {/* 🔔 Nút thông báo */}
  <div className="p-1.5 rounded-full hover:bg-gray-100 transition">
    <NotificationsDropdown className="w-4 h-4" />
  </div>

  {/* ➕ Nút mở CameraPage */}
  <button
    onClick={() => navigate("/camera")}
    className="p-1.5 rounded-full hover:bg-gray-100 transition"
    title="Quay video / chụp ảnh"
  >
    <Plus className="w-4 h-4" />
  </button>

  {/* 👤 Avatar */}
  <div className="relative">
    <button
      onClick={() => setShowMenu(!showMenu)}
      className="focus:outline-none"
    >
      <img
        src={user?.avatar || "https://www.gravatar.com/avatar?d=mp"}
        alt="avatar"
        className="w-7 h-7 rounded-full object-cover border hover:opacity-80 transition"
      />
    </button>

    {showMenu && (
      <div className="absolute right-0 mt-2 w-44 bg-white border rounded-xl shadow-lg p-2 text-sm">
        {isAuthenticated ? (
          <>
            <button
              onClick={() => {
                if (user?.identifier) {
                  navigate(`/${user.identifier}`);
                } else {
                  navigate("/profile");
                }
                setShowMenu(false);
              }}
              className="block w-full text-left px-2 py-1.5 rounded-lg hover:bg-gray-100"
            >
              Hồ sơ
            </button>
            <button
              onClick={() => {
                logout();
                navigate("/login");
              }}
              className="block w-full text-left px-2 py-1.5 rounded-lg text-red-500 hover:bg-gray-100"
            >
              Đăng xuất
            </button>
          </>
        ) : (
          <>
            <button
              onClick={() => {
                navigate("/login");
                setShowMenu(false);
              }}
              className="block w-full text-left px-2 py-1.5 rounded-lg hover:bg-gray-100"
            >
              Đăng nhập
            </button>
            <button
              onClick={() => {
                navigate("/register");
                setShowMenu(false);
              }}
              className="block w-full text-left px-2 py-1.5 rounded-lg hover:bg-gray-100"
            >
              Đăng ký
            </button>
          </>
        )}
      </div>
    )}
  </div>
</div>

  );
}
