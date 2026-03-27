import api from "../utils/api";

const streamService = {
  async createStream({
    title = "",
    description = "",
    sourceMode = "rtmp",
  } = {}) {
    const res = await api.post("/streams", { title, description, sourceMode });
    return res.data || null;
  },

  async startStream(streamId) {
    try {
      const res = await api.patch(`/streams/${streamId}/start`);
      return res.data || null;
    } catch (err) {
      console.error("startStream error:", err);
      return null;
    }
  },

  async endStream(streamId) {
    try {
      const res = await api.patch(`/streams/${streamId}/end`);
      return res.data || null;
    } catch (err) {
      console.error("endStream error:", err);
      return null;
    }
  },

  async listLiveStreams() {
    try {
      const res = await api.get("/streams/live");
      return res.data || [];
    } catch (err) {
      console.error("listLiveStreams error:", err);
      return [];
    }
  },
  async getStreamById(streamId) {
    try {
      const res = await api.get(`/streams/${streamId}`);
      return res.data || null;
    } catch (err) {
      console.error("getStreamById error:", err);
      return null;
    }
  },
  async joinStream(streamId) {
    try {
      const res = await api.post(`/streams/${streamId}/join`);
      return res.data || null;
    } catch (err) {
      console.error("joinStream error:", err);
      return null;
    }
  },

  async leaveStream(streamId) {
    try {
      const res = await api.post(`/streams/${streamId}/leave`);
      return res.data || null;
    } catch (err) {
      console.error("leaveStream error:", err);
      return null;
    }
  },
  // Kiểm tra livestream đang diễn ra của user
  async getMyActiveStream() {
    try {
      const res = await api.get("/streams/my-active");
      return res.data || null;
    } catch (err) {
      console.error("getMyActiveStream error:", err);
      return null;
    }
  },
  async getLikes(streamId) {
    try {
      const res = await api.get(`/streams/${streamId}/likes`);
      return res.data?.likes || 0;
    } catch (err) {
      console.error("getLikes error:", err);
      return 0;
    }
  },
};

export default streamService;
