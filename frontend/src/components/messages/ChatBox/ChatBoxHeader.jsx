import React, { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import conversationService from "../../../services/conversationService";

export default function ChatBoxHeader({
  conversation = null,
  other = null,
  currentUserId,
  isTyping = false,
  onLeave,
  onManage,
}) {
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);

  const isGroup = Boolean(conversation?.isGroup);

  const participants = useMemo(() => {
    if (!Array.isArray(conversation?.participants)) return [];
    return conversation.participants;
  }, [conversation]);

  // Get display name: for one-on-one, prefer nickname set by current user for the 'other' participant
  const getDisplayName = useMemo(() => {
    if (isGroup) {
      if (conversation?.name?.trim()) return conversation.name;
      const names = participants
        .filter((p) => String(p._id ?? p) !== String(currentUserId))
        .slice(0, 3)
        .map((p) => p.username || "Người dùng");
      return names.join(", ") || "Nhóm";
    }

    // one-on-one: check conversation.nicknames for an entry where setter === currentUserId and target === other._id
    const nickArr = conversation?.nicknames || [];
    if (other && Array.isArray(nickArr)) {
      const found = nickArr.find(
        (n) =>
          String(n.setter) === String(currentUserId) &&
          String(n.target) === String(other._id)
      );
      if (found && found.nickname) {
        return found.nickname;
      }
    }

    const o =
      other ||
      participants.find((p) => String(p._id) !== String(currentUserId));
    return o?.displayName || o?.username || "Người dùng";
  }, [isGroup, conversation, participants, other, currentUserId]);

  const displayAvatar = isGroup
    ? conversation?.avatar || "/default-group.png"
    : other?.avatar || "/default-avatar.png";

  // Check admin
  const amIAdmin = useMemo(() => {
    if (!isGroup) return false;
    if (!Array.isArray(conversation?.admins)) return false;
    return conversation.admins.some(
      (a) => String(a._id ?? a) === String(currentUserId)
    );
  }, [isGroup, conversation, currentUserId]);

  // Click header → open info page
  const handleHeaderClick = () => {
    if (isGroup) {
      navigate("/messages", {
        state: { openConversationId: conversation?._id },
      });
      return;
    }
    const o =
      other ||
      participants.find((p) => String(p._id) !== String(currentUserId));
    if (!o) return;
    navigate(`/${o.identifier || o._id}`);
  };

  const handleLeave = (e) => {
    e.stopPropagation();
    setMenuOpen(false);
    onLeave?.(conversation);
  };

  const handleManage = (e) => {
    e.stopPropagation();
    setMenuOpen(false);
    onManage?.(conversation);
  };

  // ===== nickname handling =====
  const handleSetNickname = async (e) => {
    // prevent header click navigation
    e?.stopPropagation?.();

    // require other participant to exist
    const target =
      other ||
      participants.find((p) => String(p._id) !== String(currentUserId));
    if (!target) {
      alert("Không tìm thấy người để đặt biệt danh");
      return;
    }

    // prompt for input (simple). You can replace with modal later.
    const currentNick =
      (conversation?.nicknames || []).find(
        (n) =>
          String(n.setter) === String(currentUserId) &&
          String(n.target) === String(target._id)
      )?.nickname || "";

    const input = window.prompt(
      `Đặt biệt danh cho ${
        target.displayName || target.username || "người này"
      } (max 30 ký tự). Để xóa, để trống và OK.`,
      currentNick || ""
    );

    // if user cancelled
    if (input === null) return;

    // trim & enforce max length here as well
    const trimmed = String(input).trim().slice(0, 30);
    const toSend = trimmed === "" ? null : trimmed;

    try {
      await conversationService.setNickname(
        conversation?._id,
        target._id || target,
        toSend
      );
      // rely on socket 'conversation_updated' emitted by server to refresh UI.
      // Give quick feedback to user:
      alert("Đã cập nhật biệt danh.");
    } catch (err) {
      console.error("[ChatBoxHeader] setNickname failed", err);
      alert("Cập nhật biệt danh thất bại.");
    }
  };

  return (
    <div
      className="flex items-center gap-3 px-4 py-3 border-b border-gray-200 cursor-pointer bg-white relative"
      onClick={handleHeaderClick}
    >
      <img
        src={displayAvatar}
        alt={getDisplayName}
        className="w-10 h-10 rounded-full object-cover"
        onError={(e) => {
          e.currentTarget.src =
            "https://vnn-imgs-f.vgcloud.vn/2020/03/23/11/trend-avatar-1.jpg";
        }}
      />

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <p className="font-semibold text-gray-800 truncate">
            {getDisplayName}
          </p>

          {/* If one-on-one conversation, show small pencil button to set nickname */}
          {!isGroup && (
            <button
              className="text-xs px-2 py-1 text-gray-500 hover:text-black"
              onClick={handleSetNickname}
              title="Đổi biệt danh (chỉ bạn thấy)"
            >
              ✏️
            </button>
          )}
        </div>

        {isTyping ? (
          <p className="text-xs text-green-500">đang nhập...</p>
        ) : isGroup ? (
          <p className="text-xs text-gray-500">
            {participants.length} thành viên
          </p>
        ) : (
          other?.status && (
            <p className="text-xs text-gray-500">{other.status}</p>
          )
        )}
      </div>

      {/* ⋮ Menu button */}
      {isGroup && (
        <>
          <button
            className="px-2 py-1 text-gray-600 hover:text-black"
            onClick={(e) => {
              e.stopPropagation();
              setMenuOpen((p) => !p);
            }}
          >
            ⋮
          </button>

          {menuOpen && (
            <div
              className="absolute right-3 top-14 bg-white border rounded shadow-lg z-20 w-48"
              onClick={(e) => e.stopPropagation()}
            >
              {amIAdmin && (
                <button
                  className="w-full text-left px-4 py-2 hover:bg-gray-100"
                  onClick={handleManage}
                >
                  ⚙ Quản lý nhóm
                </button>
              )}

              <button
                className="w-full text-left px-4 py-2 text-red-600 hover:bg-gray-100"
                onClick={handleLeave}
              >
                🚪 Rời nhóm
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
