import axios from 'axios';

const instance = axios.create({
  baseURL: 'http://localhost:5000/api' // giữ nguyên
});

// Không đặt Content-Type mặc định ở đây — để browser/axios tự set cho FormData
// Thêm interceptor để tự động gắn token
instance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

export default instance;
