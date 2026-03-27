import api from "../utils/api";

/**
 * conversationService
 * - CHỈ đổi phương thức upload avatar sang fetch (bypass axios) để tránh header default
 * - Các hàm khác giữ nguyên, trả về res.data hoặc throw khi cần
 */

const conversationService = {
  async getConversations(box = "main") {
    try {
      const res = await api.get(`/conversations`, { params: { box } });
      return res.data || { conversations: [], friends: [] };
    } catch (err) {
      console.error("getConversations error:", err);
      return { conversations: [], friends: [] };
    }
  },

  async startConversation(recipientId, text = "") {
    try {
      const res = await api.post(`/conversations`, { recipientId, text });
      return res.data || null;
    } catch (err) {
      console.error("startConversation error:", err);
      return null;
    }
  },

  async acceptRequest(conversationId) {
    try {
      const res = await api.post(`/conversations/${conversationId}/accept`);
      return res.data || null;
    } catch (err) {
      console.error("acceptRequest error:", err);
      return null;
    }
  },

  async rejectRequest(conversationId) {
    try {
      const res = await api.post(`/conversations/${conversationId}/reject`);
      return res.data || null;
    } catch (err) {
      console.error("rejectRequest error:", err);
      return null;
    }
  },

  async deleteConversationLocal(conversationId) {
    try {
      const res = await api.delete(`/conversations/${conversationId}`);
      return res.data || null;
    } catch (err) {
      console.error("deleteConversationLocal error:", err);
      return null;
    }
  },

  async pinConversation(conversationId) {
    try {
      const res = await api.post(`/conversations/${conversationId}/pin`);
      return res.data || null;
    } catch (err) {
      console.error("pinConversation error:", err);
      return null;
    }
  },

  async unpinConversation(conversationId) {
    try {
      const res = await api.post(`/conversations/${conversationId}/unpin`);
      return res.data || null;
    } catch (err) {
      console.error("unpinConversation error:", err);
      return null;
    }
  },

  async createGroup({ name = "Nhóm mới", participantIds = [], avatar = null }) {
    try {
      const body = { name, participantIds };
      if (avatar) body.avatar = avatar;
      const res = await api.post(`/conversations/group`, body);
      return res?.data || null;
    } catch (err) {
      console.error("createGroup error:", err);
      return null;
    }
  },

  async getConversationById(conversationId) {
    try {
      const res = await api.get(`/conversations/${conversationId}`);
      return res.data || null;
    } catch (err) {
      console.error("getConversationById error:", err);
      return null;
    }
  },

  async leaveGroup(conversationId) {
    try {
      const res = await api.post(`/conversations/${conversationId}/leave`);
      return res.data || null;
    } catch (err) {
      console.error("leaveGroup error:", err);
      throw err;
    }
  },

  // === GROUP MANAGEMENT ===

  async addMember(conversationId, userId) {
    try {
      const res = await api.post(`/conversations/${conversationId}/members`, { userId });
      return res.data || null;
    } catch (err) {
      console.error("addMember error:", err);
      throw err;
    }
  },

  async removeMember(conversationId, userId) {
    try {
      const res = await api.delete(`/conversations/${conversationId}/members/${userId}`);
      return res.data || null;
    } catch (err) {
      console.error("removeMember error:", err);
      throw err;
    }
  },

  async promoteAdmin(conversationId, userId) {
    try {
      const res = await api.post(`/conversations/${conversationId}/admins`, { userId, promote: true });
      return res.data || null;
    } catch (err) {
      console.error("promoteAdmin error:", err);
      throw err;
    }
  },

  async demoteAdmin(conversationId, userId) {
    try {
      const res = await api.post(`/conversations/${conversationId}/admins`, { userId, promote: false });
      return res.data || null;
    } catch (err) {
      console.error("demoteAdmin error:", err);
      throw err;
    }
  },

  promoteToAdmin(conversationId, userId) {
    return this.promoteAdmin(conversationId, userId);
  },

  demoteFromAdmin(conversationId, userId) {
    return this.demoteAdmin(conversationId, userId);
  },

  async getConversationCandidates(conversationId) {
    try {
      const res = await api.get(`/conversations/${conversationId}/candidates`);
      if (!res || typeof res.data === "undefined") return [];
      if (Array.isArray(res.data)) return res.data;
      if (Array.isArray(res.data.candidates)) return res.data.candidates;
      if (Array.isArray(res.data.users)) return res.data.users;
      const firstArr = Object.values(res.data).find((v) => Array.isArray(v));
      return firstArr || [];
    } catch (err) {
      console.error("getConversationCandidates error:", err);
      return [];
    }
  },

  getPotentialMembers(conversationId) {
    return this.getConversationCandidates(conversationId);
  },

  // === RENAME GROUP ===
  /**
   * PATCH /conversations/:id/name
   * body: { name: string }
   */
  async updateGroupName(conversationId, name) {
    if (!conversationId) throw new Error("conversationId required");
    if (typeof name !== "string" || !name.trim()) throw new Error("name required");
    try {
      const res = await api.patch(`/conversations/${conversationId}/name`, { name: name.trim() });
      return res.data || null;
    } catch (err) {
      console.error("updateGroupName error:", err);
      throw err;
    }
  },

  // === UPLOAD GROUP AVATAR ===
  /**
   * NOTE: sử dụng fetch thay vì axios để tránh header default 'application/json' của axios instance.
   * Backend route: POST /conversations/:id/avatar   (multer expects field "file")
   */
  async updateGroupAvatar(conversationId, file) {
    if (!conversationId) throw new Error("conversationId required");
    if (!file) throw new Error("file required");

    // build FormData
    const fd = new FormData();
    fd.append("file", file);

    // lấy token từ localStorage (api instance dùng token interceptor; fetch cần tự thêm)
    const token = localStorage.getItem("token");

    const url = (function () {
      // api được tạo với baseURL = http://localhost:5000/api
      // lấy base từ api.defaults.baseURL nếu có, fallback hardcode
      try {
        return (api.defaults && api.defaults.baseURL ? api.defaults.baseURL : "http://localhost:5000/api") + `/conversations/${conversationId}/avatar`;
      } catch (e) {
        return `http://localhost:5000/api/conversations/${conversationId}/avatar`;
      }
    })();

    try {
      console.debug("[conversationService] upload via fetch", { url, fileName: file.name, size: file.size });

      const res = await fetch(url, {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: fd,
        credentials: "include", // nếu backend cần cookie auth; else harmless
      });

      const text = await res.text();
      let data;
      try {
        data = text ? JSON.parse(text) : null;
      } catch (e) {
        data = { raw: text };
      }

      if (!res.ok) {
        const msg = (data && data.message) || (data && data.error) || text || `HTTP ${res.status}`;
        const err = new Error(`Upload failed: ${msg}`);
        err.response = { status: res.status, data };
        throw err;
      }

      return data;
    } catch (err) {
      console.error("updateGroupAvatar (fetch) error:", err);
      throw err;
    }
  },

  // === NICKNAME (setter -> target) ===
  /**
   * PUT /conversations/:id/nickname
   * body: { targetUserId: String, nickname: String|null }
   * nickname: null or empty to remove (server will remove entry)
   */
  async setNickname(conversationId, targetUserId, nickname) {
    if (!conversationId) throw new Error("conversationId required");
    if (!targetUserId) throw new Error("targetUserId required");
    try {
      const res = await api.put(`/conversations/${conversationId}/nickname`, { targetUserId, nickname });
      return res.data || null;
    } catch (err) {
      console.error("setNickname error:", err);
      throw err;
    }
  },
};

export default conversationService;
