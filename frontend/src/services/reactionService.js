import api from "../utils/api";

const reactionService = {
  async sendReaction(streamId, type = "heart") {
    try {
      const res = await api.post("/reactions", { streamId, type });
      return res.data || null;
    } catch (err) {
      console.error("sendReaction error:", err);
      return null;
    }
  },

  async getReactions(streamId) {
    try {
      const res = await api.get(`/reactions/${streamId}`);
      return res.data || [];
    } catch (err) {
      console.error("getReactions error:", err);
      return [];
    }
  },
};

export default reactionService;
