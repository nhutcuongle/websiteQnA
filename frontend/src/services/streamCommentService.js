import api from "../utils/api";

const streamCommentService = {
  async getComments(streamId, limit = 30) {
    try {
      const res = await api.get(`/stream-comments?streamId=${streamId}&limit=${limit}`);
      return res.data || [];
    } catch (err) {
      console.error("getComments error:", err);
      return [];
    }
  },

  async addComment(streamId, text) {
    try {
      const res = await api.post("/stream-comments", { streamId, text });
      return res.data || null;
    } catch (err) {
      console.error("addComment error:", err);
      return null;
    }
  },

  async toggleLike(commentId) {
    try {
      const res = await api.post(`/stream-comments/${commentId}/like`);
      return res.data || null;
    } catch (err) {
      console.error("toggleLike error:", err);
      return null;
    }
  },

  async deleteComment(commentId) {
    try {
      const res = await api.delete(`/stream-comments/${commentId}`);
      return res.data || null;
    } catch (err) {
      console.error("deleteComment error:", err);
      return null;
    }
  },
};

export default streamCommentService;
