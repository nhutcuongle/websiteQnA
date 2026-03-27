import axios from "./axiosClient";

export const getProfile = (identifier) => {
  const url = identifier ? `/user/by-identifier/${identifier}` : "/user/me";
  return axios.get(url);
};

export const updateProfile = (data) => axios.put("/user/update-profile", data);

export const changePassword = (data) => axios.put("/user/change-password", data);

export const uploadAvatar = (file) => {
  const formData = new FormData();
  formData.append("file", file); // backend expects: upload.single("file")
  
  // baseURL = http://localhost:5000/api → KHÔNG thêm /api ở đây
  return axios.post("/upload", formData);
};
