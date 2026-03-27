import api from "../utils/api";

const messageService = {
  async getMessages(conversationId) {
    try {
      const res = await api.get(`/messages/${conversationId}`);
      return res.data || [];
    } catch (err) {
      console.error("getMessages error:", err);
      return [];
    }
  },

  async sendMessage(conversationId, recipientId, text, extra = {}) {
    try {
      const payload = {
        conversationId,
        recipientId,
        text,
      };

      if (extra.replyTo) payload.replyTo = extra.replyTo;
      if (extra.forwardFrom) payload.forwardFrom = extra.forwardFrom;
      if (extra.reactions) payload.reactions = extra.reactions;

      const res = await api.post(`/messages`, payload);
      return res.data || null;
    } catch (err) {
      console.error("sendMessage error:", err);
      return null;
    }
  },

  async editMessage(messageId, text) {
    try {
      const res = await api.put(`/messages/${messageId}`, { text });
      return res.data || null;
    } catch (err) {
      console.error("editMessage error:", err);
      return null;
    }
  },

  async markAsRead(conversationId) {
    try {
      await api.post(`/messages/${conversationId}/read`);
    } catch (err) {
      console.error("markAsRead error:", err);
    }
  },

  async recallMessage(messageId) {
    try {
      await api.post(`/messages/${messageId}/recall`);
    } catch (err) {
      console.error("recallMessage error:", err);
    }
  },

  async deleteMessageLocal(messageId) {
    try {
      await api.post(`/messages/${messageId}/delete`);
    } catch (err) {
      console.error("deleteMessageLocal error:", err);
    }
  },

  // Upload file (image / video / audio)
  async sendFileMessage(formData) {
    try {
      const res = await api.post(`/messages/upload`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      return res.data || null;
    } catch (err) {
      console.error("sendFileMessage error:", err);
      return null;
    }
  },

  // Reaction
  async reactMessage(messageId, emoji) {
    try {
      const res = await api.post(`/messages/${messageId}/react`, { emoji });
      return res.data || null;
    } catch (err) {
      console.error("reactMessage error:", err);
      return null;
    }
  },

  // Remove reaction (if backend supports)
  async removeReaction(messageId) {
    try {
      const res = await api.post(`/messages/${messageId}/react/remove`);
      return res.data || null;
    } catch (err) {
      console.error("removeReaction error:", err);
      return null;
    }
  },

  // Forward message
  // args: { targetConversationId, sourceMessageId }
  async forwardMessage({ targetConversationId, sourceMessageId }) {
    try {
      if (!targetConversationId || !sourceMessageId) {
        throw new Error("forwardMessage requires targetConversationId and sourceMessageId");
      }
      const payload = { targetConversationId, sourceMessageId };
      const res = await api.post(`/messages/forward`, payload);
      return res.data || null;
    } catch (err) {
      console.error("forwardMessage error:", err);
      return null;
    }
  },

  // ===========================
  // PIN / UNPIN / GET PINNED
  // ===========================
  async pinMessage(messageId) {
    try {
      const res = await api.post(`/messages/${messageId}/pin`);
      return res.data || null;
    } catch (err) {
      console.error("pinMessage error:", err);
      return null;
    }
  },

  async unpinMessage(messageId) {
    try {
      const res = await api.post(`/messages/${messageId}/unpin`);
      return res.data || null;
    } catch (err) {
      console.error("unpinMessage error:", err);
      return null;
    }
  },

  async getPinnedMessages(conversationId) {
    try {
      const res = await api.get(`/messages/${conversationId}/pinned`);
      return res.data?.pinned || [];
    } catch (err) {
      console.error("getPinnedMessages error:", err);
      return [];
    }
  },
};

export default messageService;
