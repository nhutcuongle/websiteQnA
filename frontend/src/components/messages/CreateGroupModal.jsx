// frontend/src/components/messages/CreateGroupModal.jsx
import { useState, useMemo, useEffect } from "react";
import conversationService from "../../services/conversationService";

/**
 * Props:
 * - open (bool)
 * - onClose ()
 * - friends (array)
 * - conversations (array)
 * - currentUserId (string)
 * - onCreated(conversation)
 */
export default function CreateGroupModal({
  open,
  onClose,
  friends = [],
  conversations = [],
  currentUserId,
  onCreated,
}) {
  const [name, setName] = useState("");
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);

  // avatar options: 'none' | 'url' | 'firstSelected' | 'upload'
  const [avatarSource, setAvatarSource] = useState("none");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [avatarPreviewError, setAvatarPreviewError] = useState(false);

  // file upload
  const [avatarFile, setAvatarFile] = useState(null);
  const [avatarFilePreview, setAvatarFilePreview] = useState("");

  useEffect(() => {
    if (!open) {
      setName("");
      setSelected([]);
      setLoading(false);
      setAvatarSource("none");
      setAvatarUrl("");
      setAvatarPreviewError(false);

      setAvatarFile(null);
      if (avatarFilePreview) {
        try {
          URL.revokeObjectURL(avatarFilePreview);
        } catch (e) {}
      }
      setAvatarFilePreview("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // build candidate list from friends + conversations
  const candidates = useMemo(() => {
    const map = new Map();
    const addUser = (u) => {
      if (!u) return;
      const id = String(u._id || u);
      if (id === String(currentUserId)) return;
      if (!map.has(id)) {
        const obj =
          typeof u === "string"
            ? { _id: id, username: "Người dùng", avatar: null }
            : {
                _id: u._id || id,
                username: u.username || u.name || "Người dùng",
                avatar: u.avatar || null,
                identifier: u.identifier,
              };
        map.set(id, obj);
      }
    };

    if (Array.isArray(friends)) friends.forEach(addUser);
    if (Array.isArray(conversations)) {
      conversations.forEach((c) => {
        (c.participants || []).forEach(addUser);
        if (c.lastMessage?.sender) addUser(c.lastMessage.sender);
      });
    }

    return Array.from(map.values());
  }, [friends, conversations, currentUserId]);

  const toggleSelect = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  // handle file selection + preview
  const handleUploadFile = (file) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("File không phải là ảnh!");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert("Ảnh quá lớn, giới hạn 5MB.");
      return;
    }

    if (avatarFilePreview) {
      try {
        URL.revokeObjectURL(avatarFilePreview);
      } catch (e) {}
    }

    setAvatarFile(file);
    setAvatarFilePreview(URL.createObjectURL(file));
  };

  // upload to backend (must send field name "file" because backend expects upload.single("file"))
  const uploadAvatarToServer = async () => {
    if (!avatarFile) return null;

    const formData = new FormData();
    formData.append("file", avatarFile); // <-- MUST be "file"

    const token = localStorage.getItem("token"); // adjust if you store token elsewhere

    try {
      const res = await fetch("http://localhost:5000/api/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      console.debug("[upload] status", res.status);

      const ct = res.headers.get("content-type") || "";
      let body;
      if (ct.includes("application/json")) body = await res.json();
      else body = await res.text();

      console.debug("[upload] body", body);

      if (!res.ok) {
        console.error("Upload failed:", res.status, body);
        return null;
      }

      // expecting { success: true, url: "..." } or { url: "..." }
      // Backend trả: { success: true, file: { path: "https://..." } }
      return (
        body?.url ||
        body?.file?.path ||
        body?.file?.secure_url ||
        (body?.urls && body.urls[0]) ||
        null
      );
    } catch (err) {
      console.error("Upload avatar error:", err);
      return null;
    }
  };

  // create group: upload if needed, then call createGroup service
  const handleCreate = async () => {
    if (!name.trim()) {
      alert("Vui lòng nhập tên nhóm");
      return;
    }
    // ❌ CHẶN NHÓM < 3 NGƯỜI (creator + ít nhất 2 người khác)
    if (selected.length < 2) {
      alert("Nhóm chat phải có ít nhất 3 thành viên");
      return;
    }

    setLoading(true);

    try {
      const participantIds = Array.from(
        new Set([...selected.map(String), String(currentUserId)])
      );
      let avatarToSend = null;

      // 1. upload file if chosen
      if (avatarSource === "upload") {
        if (!avatarFile) {
          alert("Bạn chưa chọn ảnh để upload.");
          setLoading(false);
          return;
        }
        const uploadedURL = await uploadAvatarToServer();
        if (!uploadedURL) {
          alert("Tải ảnh lên thất bại. Vui lòng thử lại.");
          setLoading(false);
          return;
        }
        avatarToSend = uploadedURL;
      }

      // 2. url option
      if (
        !avatarToSend &&
        avatarSource === "url" &&
        avatarUrl &&
        !avatarPreviewError
      ) {
        avatarToSend = avatarUrl;
      }

      // 3. firstSelected fallback
      if (!avatarToSend && avatarSource === "firstSelected") {
        const firstSel = candidates.find(
          (c) => String(c._id) === String(selected[0])
        );
        if (firstSel?.avatar) avatarToSend = firstSel.avatar;
      }

      console.debug("[CreateGroup] avatarToSend:", avatarToSend);

      const body = { name, participantIds };
      if (avatarToSend) body.avatar = avatarToSend;

      const res = await conversationService.createGroup(body);
      const convo = res?.conversation || res;
      if (convo && convo._id) {
        onCreated?.(convo);
        onClose?.();
      } else {
        console.warn("createGroup unexpected response", res);
        alert("Tạo nhóm thất bại (dữ liệu trả về không hợp lệ).");
      }
    } catch (err) {
      console.error("Create group failed:", err);
      alert("Tạo nhóm thất bại");
    } finally {
      setLoading(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md">
        <h2 className="text-xl font-semibold mb-4">Tạo nhóm chat</h2>

        <input
          className="w-full border px-3 py-2 rounded mb-3"
          placeholder="Tên nhóm..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />

        <p className="font-medium mb-1">Avatar nhóm</p>

        <div className="space-y-2 mb-3">
          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="avatarSource"
              checked={avatarSource === "none"}
              onChange={() => setAvatarSource("none")}
            />
            <span>Không đặt</span>
          </label>

          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="avatarSource"
              checked={avatarSource === "firstSelected"}
              onChange={() => setAvatarSource("firstSelected")}
            />
            <span>Dùng avatar thành viên đầu tiên</span>
          </label>

          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="avatarSource"
              checked={avatarSource === "url"}
              onChange={() => setAvatarSource("url")}
            />
            <span>Nhập URL</span>
          </label>

          {avatarSource === "url" && (
            <div className="pl-6">
              <input
                className="w-full border px-3 py-2 rounded mb-2"
                placeholder="https://example.com/img.jpg"
                value={avatarUrl}
                onChange={(e) => {
                  setAvatarUrl(e.target.value);
                  setAvatarPreviewError(false);
                }}
              />
              <img
                src={avatarUrl || "/default-group.png"}
                className="w-20 h-20 rounded object-cover border"
                onError={(e) => {
                  e.currentTarget.onerror = null;
                  setAvatarPreviewError(true);
                  e.currentTarget.src = "/default-group.png";
                }}
                alt="preview"
              />
              {avatarPreviewError && (
                <div className="text-sm text-red-500">URL không hợp lệ.</div>
              )}
            </div>
          )}

          <label className="flex items-center gap-2">
            <input
              type="radio"
              name="avatarSource"
              checked={avatarSource === "upload"}
              onChange={() => setAvatarSource("upload")}
            />
            <span>Tải ảnh lên</span>
          </label>

          {avatarSource === "upload" && (
            <div className="pl-6">
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleUploadFile(e.target.files?.[0])}
              />
              {avatarFilePreview && (
                <img
                  src={avatarFilePreview}
                  alt="file preview"
                  className="mt-2 w-20 h-20 rounded object-cover border"
                />
              )}
            </div>
          )}
        </div>

        <p className="font-medium mb-2">Chọn thành viên:</p>
        <div className="max-h-60 overflow-y-auto border rounded p-2 space-y-2">
          {candidates.map((f) => (
            <label
              key={f._id}
              className="flex items-center gap-2 cursor-pointer hover:bg-gray-50 rounded p-1"
            >
              <input
                type="checkbox"
                checked={selected.includes(String(f._id))}
                onChange={() => toggleSelect(String(f._id))}
              />
              <img
                src={f.avatar || "/default-avatar.png"}
                alt={f.username || "Người dùng"}
                className="w-8 h-8 rounded-full object-cover"
              />
              <span className="text-sm">{f.username}</span>
            </label>
          ))}
        </div>

        <div className="flex justify-end mt-4 gap-3">
          <button onClick={onClose} className="px-4 py-2 border rounded">
            Hủy
          </button>
          <button
            onClick={handleCreate}
            disabled={loading}
            className="px-4 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
          >
            {loading ? "Đang tạo..." : "Tạo nhóm"}
          </button>
        </div>
      </div>
    </div>
  );
}
