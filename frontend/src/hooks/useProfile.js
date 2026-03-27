// frontend/src/hooks/useProfile.js
import { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import {
  getProfile,
  updateProfile,
  changePassword,
  uploadAvatar,
} from "../services/profileService";
import {
  getFollowStatus,
  followUser,
  unfollowUser,
  getFollowers,
  getFollowing,
} from "../services/followService";

/**
 * useProfile hook
 * - identifier: username or id (depends on your API)
 * - currentUser: current user object
 * - setUser: setter from AuthContext to update stored user
 */
export default function useProfile(identifier, currentUser, setUser) {
  const [form, setForm] = useState(null);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [followStatus, setFollowStatus] = useState("none");
  const [followList, setFollowList] = useState([]);
  const [modalType, setModalType] = useState(null);
  const isMe = !identifier || currentUser?.identifier === identifier;

  // Robust fetchProfile: accept res.data or res.data.user
  const fetchProfile = async () => {
    try {
      const res = await getProfile(identifier);
      // backend might return { data: user } or { data: { user } }
      const data = res?.data?.user ?? res?.data ?? null;
      if (!data) {
        toast.error("Không thể tải hồ sơ người dùng");
        return;
      }

      setForm(data);
      // followersCount/followingCount may be number or arrays
      setFollowersCount(data.followersCount ?? data.followers?.length ?? 0);
      setFollowingCount(data.followingCount ?? data.following?.length ?? 0);
    } catch (err) {
      console.error("fetchProfile error:", err);
      toast.error("Không thể tải hồ sơ người dùng");
    }
  };

  const fetchFollowStatus = async () => {
    if (isMe || !form?._id) return;
    try {
      const res = await getFollowStatus(form._id);
      // res.data.status expected
      setFollowStatus(res?.data?.status ?? "none");
    } catch (err) {
      console.warn("fetchFollowStatus failed", err);
    }
  };

  const handleFollowToggle = async () => {
    if (!form?._id) return;
    try {
      if (["none", "followed_by"].includes(followStatus)) {
        await followUser(form._id);
        setFollowStatus((prev) =>
          prev === "followed_by" ? "friend" : "following"
        );
        toast.success("Đã theo dõi");
      } else {
        if (!window.confirm("Bạn có muốn hủy theo dõi không?")) return;
        await unfollowUser(form._id);
        setFollowStatus((prev) => (prev === "friend" ? "followed_by" : "none"));
        toast.success("Đã hủy theo dõi");
      }
      // refresh profile counts
      fetchProfile();
    } catch (err) {
      console.error("handleFollowToggle error:", err);
      toast.error("Thao tác thất bại");
    }
  };

  const handleShowModal = async (type) => {
    try {
      setModalType(type);
      const fetchFn = type === "followers" ? getFollowers : getFollowing;
      const res = await fetchFn(form._id);
      setFollowList(res?.data ?? []);
    } catch (err) {
      console.error("handleShowModal error:", err);
      toast.error("Không thể lấy danh sách");
    }
  };

  const handleSaveProfile = async (updatedForm = form) => {
    try {
      await updateProfile(updatedForm);
      toast.success("Cập nhật hồ sơ thành công");
      const { data } = await getProfile(identifier);
      const newUser = data?.user ?? data;
      setUser?.(newUser);
      localStorage.setItem("user", JSON.stringify(newUser));
      fetchProfile();
    } catch (err) {
      console.error("handleSaveProfile error:", err);
      toast.error(err?.response?.data?.message || "Lỗi khi cập nhật");
    }
  };

    const handleAvatarUpload = async (e) => {
  console.log(">>> handleAvatarUpload event:", e);
  const file = e.target.files?.[0];
  console.log(">>> handleAvatarUpload file:", file);

  if (!file) {
    toast.error("Không tìm thấy file ảnh để upload");
    return;
  }

  try {
    const res = await uploadAvatar(file);

    // Có thể có nhiều dạng response:
    // 1) { success: true, url: "https://..." }
    // 2) { urls: ["https://..."] }
    // 3) "https://..."  (nếu server trả trực tiếp string)
    // 4) { success: true, file: { path: "https://..." } } (multer attached file)
    let url = null;

    // case 1
    if (res?.data?.url && typeof res.data.url === "string") {
      url = res.data.url;
    }
    // case 2
    else if (Array.isArray(res?.data?.urls) && res.data.urls.length > 0) {
      url = res.data.urls[0];
    }
    // case 3
    else if (typeof res?.data === "string") {
      url = res.data;
    }
    // case 4: multer file object (sometimes returned)
    else if (res?.data?.file?.path && typeof res.data.file.path === "string") {
      url = res.data.file.path;
    }
    // fallback: try res.data.url or res.data.urls or res.data.file or res.data directly
    else {
      url = res?.data?.url ?? (Array.isArray(res?.data?.urls) ? res.data.urls[0] : null) ?? res?.data?.file?.path ?? null;
    }

    if (!url) {
      console.error("uploadAvatar: Không parse được URL từ response:", res?.data);
      toast.error("Lỗi khi lấy URL ảnh từ server");
      return;
    }

    const updatedForm = { ...form, avatar: url }; // ensure avatar is string
    setForm(updatedForm);
    await handleSaveProfile(updatedForm);
    toast.success("Đã cập nhật ảnh đại diện!");
  } catch (err) {
    console.error("handleAvatarUpload error:", err);
    toast.error("Lỗi khi cập nhật avatar");
  }
};



  useEffect(() => {
    fetchProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [identifier, currentUser]);

  useEffect(() => {
    fetchFollowStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form?._id]);

  return {
    isMe,
    form,
    setForm,
    followersCount,
    followingCount,
    followStatus,
    handleFollowToggle,
    handleAvatarUpload,
    handleShowModal,
    handleSaveProfile,
    followList,
    modalType,
    setModalType,
  };
}
