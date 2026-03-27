import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError("Vui lòng nhập email và mật khẩu.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("http://localhost:5000/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (res.ok) {
        login(data.user, data.token);
        navigate("/home");
      } else {
        setError(data.message || "Đăng nhập thất bại.");
      }
    } catch (err) {
      console.error(err);
      setError("Lỗi khi gọi API.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 px-4">
      <div className="max-w-md w-full bg-white shadow-lg rounded-2xl p-8 ring-1 ring-gray-100">
        <div className="flex items-center justify-center mb-4">
          <div className="bg-blue-100 rounded-full p-3 shadow-sm mr-3">
            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-blue-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c.667-2 2-3 4-3 2.5 0 4 1.5 4 4v3a2 2 0 01-2 2H6a2 2 0 01-2-2v-3c0-2.5 1.5-4 4-4 2 0 3.333 1 4 3z" />
            </svg>
          </div>
          <h2 className="text-2xl font-extrabold text-gray-800">Đăng nhập</h2>
        </div>

        {error && (
          <div className="mb-4 p-3 text-sm text-red-700 bg-red-100 rounded">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1">Email</label>
            <input
              type="email"
              placeholder="you@example.com"
              className="w-full border border-gray-200 p-3 rounded-lg focus:ring-2 focus:ring-blue-200 focus:outline-none"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-600 mb-1">Mật khẩu</label>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                placeholder="Mật khẩu"
                className="w-full border border-gray-200 p-3 rounded-lg focus:ring-2 focus:ring-blue-200 focus:outline-none pr-12"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-sm text-gray-500 px-2 py-1 rounded"
                aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              >
                {showPassword ? "Ẩn" : "Hiện"}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center space-x-2">
              <input id="remember" type="checkbox" className="h-4 w-4 text-blue-600 rounded" />
              <label htmlFor="remember" className="text-gray-600">Ghi nhớ</label>
            </div>
            <a href="/forgot" className="text-blue-600 hover:underline"></a>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-gradient-to-r from-blue-600 to-blue-500 text-white p-3 rounded-lg font-semibold shadow hover:from-blue-700 hover:to-blue-600 disabled:opacity-60"
          >
            {loading ? "Đang xử lý..." : "Đăng nhập"}
          </button>

          <div className="text-center text-sm text-gray-600">
            Chưa có tài khoản?{" "}
            <a href="/register" className="text-blue-600 font-medium hover:underline">Đăng ký</a>
          </div>
        </form>
      </div>
    </div>
  );
}

export default Login;
