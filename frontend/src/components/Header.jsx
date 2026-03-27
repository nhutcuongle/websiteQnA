
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import NotificationsDropdown from "./NotificationsDropdown";

function Header() {
  const { user, isAuthenticated, logout } = useAuth();
  return (
    <header className="bg-white shadow px-6 py-4 flex justify-between items-center sticky top-0 z-50">
      <Link to="/home" className="text-2xl font-bold text-blue-600">
        <img
          src="https://www.hutech.edu.vn/images/logo.png"
          alt="HUTECH Logo"
        
        />
      </Link>

      <div className="flex items-center gap-4">
        {isAuthenticated ? (
          <>
            <NotificationsDropdown />
            <div className="relative group flex items-center gap-2">
              <Link to="/profile">
                <img
                  src={user?.avatar || "https://www.gravatar.com/avatar?d=mp"}
                  alt="avatar"
                  className="w-8 h-8 rounded-full object-cover border hover:opacity-80 transition"
                />
              </Link>

              {/* Tooltip phía dưới avatar */}
              <div className="absolute left-1/2 top-full mt-2 -translate-x-1/2 px-3 py-1 rounded-md bg-gray-800 text-white text-sm opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none z-50 max-w-xs w-max text-center shadow-lg">
                👋 Xin chào, {user?.username || "người dùng"}!
              </div>
            </div>

            <button
              onClick={logout}
              className="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600"
            >
              Đăng xuất
            </button>
          </>
        ) : (
          <>
            <Link to="/login" className="text-blue-500 hover:underline">
              Đăng nhập
            </Link>
            <Link to="/register" className="text-blue-500 hover:underline">
              Đăng ký
            </Link>
          </>
        )}
      </div>
    </header>
  );
}

export default Header;
