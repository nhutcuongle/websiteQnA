// frontend/src/components/messages/GroupManageModal.jsx
import React, { useEffect, useState, useContext, useRef } from "react";
import { SocketContext } from "../../context/SocketContext";
import { useAuth } from "../../context/AuthContext";

import conversationService from "../../services/conversationService";

/**
 * Props:
 * - open (bool)
 * - conversation (object)  // full convo with participants & admins ideally
 * - onClose()              // called when modal closed; parent should refresh convo
 * - onUpdated(conversation) // optional: callback with updated conversation
 */
export default function GroupManageModal({ open, conversation, onClose, onUpdated }) {
  const { socket } = useContext(SocketContext);
  const { user } = useAuth();

  const fileInputRef = useRef(null);

  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState([]); // array of user objects
  const [admins, setAdmins] = useState([]); // array of user id strings
  const [potential, setPotential] = useState([]); // candidate users to add
  const [search, setSearch] = useState("");
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [error, setError] = useState(null);

  // NEW: name editing state
  const [editingName, setEditingName] = useState("");
  const [renaming, setRenaming] = useState(false);

  // init when modal opens
  useEffect(() => {
    if (!open) return;
    setError(null);

    setMembers(Array.isArray(conversation?.participants) ? conversation.participants : []);

    const adminIds =
      Array.isArray(conversation?.admins)
        ? conversation.admins.map((a) => (a && a._id ? String(a._id) : String(a)))
        : [];
    setAdmins(adminIds);

    // initialize editingName from prop
    setEditingName(conversation?.name || "");

    (async () => {
      try {
        const pot = await conversationService.getPotentialMembers(conversation?._id);
        let potArray = [];
        if (Array.isArray(pot)) potArray = pot;
        else if (pot && typeof pot === "object") {
          potArray = pot.candidates || pot.users || pot.potential || pot.list || [];
        } else {
          potArray = [];
        }
        const memberIds = new Set((conversation?.participants || []).map((p) => String(p._id || p)));
        const filtered = (potArray || []).filter((u) => !memberIds.has(String(u._id || u)));
        setPotential(filtered);
      } catch (e) {
        console.error("GroupManageModal: load potential failed", e);
        setPotential([]);
      }
    })();
  }, [open, conversation]);

  if (!open) return null;

  const isAdmin = (uid) =>
    admins.some((a) => String(a) === String(uid) || (a && a._id && String(a._id) === String(uid)));

  const amIAdmin = () => {
    const myId = String(user?._id || user);
    return isAdmin(myId);
  };

  // ---- Rename group ----
  const handleRename = async () => {
    if (!conversation?._id) return;
    const name = (editingName || "").trim();
    if (!name) {
      alert("Tên nhóm không được để trống.");
      return;
    }
    setError(null);
    setRenaming(true);
    try {
      const res = await conversationService.updateGroupName(conversation._id, name);
      // nếu server trả conversation mới thì cập nhật parent
      if (res?.conversation) {
        onUpdated?.(res.conversation);
      } else {
        // fallback: emit socket để các client cập nhật realtime
        try {
          socket?.emit("conversation_renamed", { conversationId: conversation._id, name });
        } catch (e) {}
        // cập nhật local optimistic
        onUpdated && onUpdated({ ...conversation, name });
      }
      alert("Đổi tên nhóm thành công.");
    } catch (err) {
      console.error("rename failed", err);
      const msg = err?.response?.data?.message || err.message || "Đổi tên thất bại.";
      setError(msg);
      alert("Đổi tên thất bại: " + msg);
    } finally {
      setRenaming(false);
    }
  };

  // ---- Add / Remove / Promote / Demote / Avatar upload (giữ nguyên) ----
  const handleAdd = async (userToAdd) => {
    if (!conversation?._id || !userToAdd) return;
    setError(null);
    setLoading(true);
    try {
      const uid = userToAdd._id || userToAdd;
      const res = await conversationService.addMember(conversation._id, uid);
      const newMember = userToAdd._id ? userToAdd : { _id: uid, username: userToAdd.username || "Người dùng" };
      setMembers((prev) => {
        if (prev.some((m) => String(m._id || m) === String(newMember._id || newMember))) return prev;
        return [...prev, newMember];
      });
      setPotential((prev) => prev.filter((p) => String(p._id || p) !== String(uid)));
      if (res?.conversation) onUpdated?.(res.conversation);
      else {
        try {
          socket?.emit("conversation_member_added", { conversationId: conversation._id, user: newMember });
        } catch (e) {}
      }
    } catch (err) {
      console.error("add member failed", err);
      setError(err?.response?.data?.message || "Thêm thành viên thất bại.");
      alert("Thêm thành viên thất bại: " + (err?.response?.data?.message || err.message || ""));
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async (member) => {
    if (!conversation?._id || !member) return;
    if (!confirm(`Bạn có chắc muốn loại ${member.username || "người dùng"} khỏi nhóm?`)) return;
    setError(null);
    setLoading(true);
    try {
      const uid = member._id || member;
      const res = await conversationService.removeMember(conversation._id, uid);
      setMembers((prev) => prev.filter((m) => String(m._id || m) !== String(uid)));
      setAdmins((prev) => prev.filter((a) => String(a) !== String(uid)));
      if (res?.conversation) onUpdated?.(res.conversation);
      else {
        try {
          socket?.emit("conversation_member_removed", { conversationId: conversation._id, userId: String(uid) });
        } catch (e) {}
      }
    } catch (err) {
      console.error("remove member failed", err);
      setError(err?.response?.data?.message || "Xóa thành viên thất bại.");
      alert("Xóa thành viên thất bại: " + (err?.response?.data?.message || err.message || ""));
    } finally {
      setLoading(false);
    }
  };

  const handlePromote = async (member) => {
    if (!conversation?._id || !member) return;
    setError(null);
    setLoading(true);
    try {
      const uid = member._id || member;
      const res = await conversationService.promoteAdmin(conversation._id, uid);
      setAdmins((prev) => Array.from(new Set([...prev, String(uid)])));
      if (res?.conversation) onUpdated?.(res.conversation);
      else {
        try {
          socket?.emit("conversation_admin_changed", {
            conversationId: conversation._id,
            userId: String(uid),
            promoted: true,
          });
        } catch (e) {}
      }
    } catch (err) {
      console.error("promote failed", err);
      setError(err?.response?.data?.message || "Cấp quyền admin thất bại.");
      alert("Cấp quyền admin thất bại: " + (err?.response?.data?.message || err.message || ""));
    } finally {
      setLoading(false);
    }
  };

  const handleDemote = async (member) => {
    if (!conversation?._id || !member) return;
    if (!confirm(`Bạn có chắc muốn thu hồi quyền quản trị của ${member.username || "người dùng"}?`)) return;
    setError(null);
    setLoading(true);
    try {
      const uid = member._id || member;
      const res = await conversationService.demoteAdmin(conversation._id, uid);
      setAdmins((prev) => prev.filter((a) => String(a) !== String(uid)));
      if (res?.conversation) onUpdated?.(res.conversation);
      else {
        try {
          socket?.emit("conversation_admin_changed", {
            conversationId: conversation._id,
            userId: String(uid),
            promoted: false,
          });
        } catch (e) {}
      }
    } catch (err) {
      console.error("demote failed", err);
      setError(err?.response?.data?.message || "Thu hồi quyền admin thất bại.");
      alert("Thu hồi quyền admin thất bại: " + (err?.response?.data?.message || err.message || ""));
    } finally {
      setLoading(false);
    }
  };

  const onFileInputChange = (e) => {
    const f = e.target.files?.[0];
    if (f) uploadAvatarFile(f);
    e.target.value = "";
  };

  const uploadAvatarFile = async (file) => {
    if (!file || !conversation?._id) return;
    setError(null);
    setAvatarUploading(true);

    try {
      console.log("[GroupManageModal] uploading avatar", { conversationId: conversation._id, fileName: file.name, size: file.size });

      const maxMB = 10;
      if (file.size > maxMB * 1024 * 1024) {
        throw new Error(`File quá lớn (max ${maxMB}MB).`);
      }

      const res = await conversationService.updateGroupAvatar(conversation._id, file);
      console.log("[GroupManageModal] updateGroupAvatar response:", res);

      const newAvatar = res?.conversation?.avatar || res?.avatar || null;
      if (newAvatar) {
        onUpdated && onUpdated({ ...conversation, avatar: newAvatar });
      } else if (res?.conversation) {
        onUpdated && onUpdated(res.conversation);
      }

      try {
        socket?.emit("conversation_avatar_updated", { conversationId: conversation._id, avatar: newAvatar });
      } catch (e) {}
    } catch (err) {
      console.error("avatar upload failed", err);
      setError(err?.response?.data?.message || err.message || "Cập nhật ảnh nhóm thất bại.");
      alert("Cập nhật ảnh nhóm thất bại: " + (err?.response?.data?.message || err.message || ""));
    } finally {
      setAvatarUploading(false);
    }
  };

  const filteredPotential = (potential || []).filter((p) => {
    const q = (search || "").trim().toLowerCase();
    if (!q) return true;
    const name = String(p.username || p.name || p._id || "").toLowerCase();
    return name.includes(q);
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-40 p-4">
      <div className="w-full max-w-3xl bg-white rounded-lg shadow-lg overflow-auto max-h-[90vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b">
          <div>
            <h3 className="text-lg font-semibold">Quản lý nhóm</h3>
            {/* NEW: show current group name */}
            <div className="text-sm text-gray-600 mt-1">Tên nhóm: <strong>{conversation?.name}</strong></div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={onFileInputChange}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1 border rounded text-sm bg-white hover:bg-gray-50"
              title="Đổi ảnh nhóm"
            >
              {avatarUploading ? "Đang tải..." : "Đổi ảnh"}
            </button>

            <button
              onClick={() => onClose?.()}
              className="px-3 py-1 bg-gray-100 rounded hover:bg-gray-200"
            >
              Đóng
            </button>
          </div>
        </div>

        {/* NEW: Rename UI */}
        <div className="p-4 border-b">
          <div className="flex gap-2 items-center">
            <input
              placeholder="Tên nhóm..."
              value={editingName}
              onChange={(e) => setEditingName(e.target.value)}
              className="flex-1 border px-3 py-2 rounded"
            />
            <button
              onClick={handleRename}
              disabled={!amIAdmin() || renaming || (editingName || "").trim() === ""}
              className="px-3 py-2 bg-blue-600 text-white rounded disabled:opacity-50"
            >
              {renaming ? "Đang lưu..." : "Lưu tên"}
            </button>
          </div>
          <div className="text-xs text-gray-500 mt-2">Chỉ quản trị viên mới có thể đổi tên nhóm.</div>
        </div>

        <div className="p-4 grid grid-cols-2 gap-4">
          {/* Left: members & admins */}
          <div>
            <h4 className="font-medium mb-2">Thành viên ({members.length})</h4>
            {error && <div className="text-red-600 text-sm mb-2">{error}</div>}
            <ul className="space-y-2 max-h-64 overflow-auto">
              {members.map((m) => {
                const id = String(m._id || m);
                const username = m.username || m.name || "Người dùng";
                const amAdmin = isAdmin(id);

                return (
                  <li key={id} className="flex items-center justify-between gap-2 border p-2 rounded">
                    <div className="flex items-center gap-3">
                      <img src={m.avatar || "/default-avatar.png"} alt={username} className="w-8 h-8 rounded-full object-cover" />
                      <div>
                        <div className="font-medium text-sm">{username}</div>
                        <div className="text-xs text-gray-500">{amAdmin ? "Quản trị viên" : "Thành viên"}</div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {amIAdmin() && String(user?._id) !== id && (
                        <>
                          {amAdmin ? (
                            <button
                              className="px-2 py-1 text-sm border rounded text-gray-700"
                              onClick={() => handleDemote(m)}
                              title="Thu hồi quyền admin"
                            >
                              Thu hồi
                            </button>
                          ) : (
                            <button
                              className="px-2 py-1 text-sm border rounded bg-white"
                              onClick={() => handlePromote(m)}
                              title="Cấp quyền admin"
                            >
                              Cấp quyền
                            </button>
                          )}
                          <button
                            className="px-2 py-1 text-sm border rounded text-red-600"
                            onClick={() => handleRemove(m)}
                          >
                            Xóa
                          </button>
                        </>
                      )}

                      {!amIAdmin() && String(user?._id) === id && (
                        <span className="text-xs text-gray-500">Bạn</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Right: potential members to add */}
          <div>
            <h4 className="font-medium mb-2">Thêm thành viên</h4>
            <div className="mb-2">
              <input
                placeholder="Tìm kiếm người đã nhắn..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full border px-3 py-2 rounded"
              />
            </div>

            <div className="max-h-64 overflow-auto space-y-2">
              {filteredPotential.length === 0 && (
                <div className="text-sm text-gray-500">Không tìm thấy thành viên phù hợp.</div>
              )}
              {filteredPotential.map((p) => {
                const id = String(p._id || p);
                return (
                  <div key={id} className="flex items-center justify-between gap-2 border p-2 rounded">
                    <div className="flex items-center gap-3">
                      <img src={p.avatar || "/default-avatar.png"} alt={p.username || p.name} className="w-8 h-8 rounded-full object-cover" />
                      <div>
                        <div className="font-medium text-sm">{p.username || p.name || id}</div>
                        <div className="text-xs text-gray-500">Đã nhắn</div>
                      </div>
                    </div>
                    <div>
                      <button
                        className="px-2 py-1 text-sm border rounded bg-green-50"
                        onClick={() => handleAdd(p)}
                        disabled={loading}
                      >
                        Thêm
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="px-4 py-3 border-t text-right">
          <button
            onClick={() => onClose?.()}
            className="px-4 py-2 bg-gray-100 rounded hover:bg-gray-200"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
