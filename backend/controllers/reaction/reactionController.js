import Reaction from "../../models/Reaction.js";
import Stream from "../../models/Stream.js";

const reactionBuffer = {};

export const sendReaction = async (req, res) => {
  try {
    const { streamId, type } = req.body;
    const userId = req.user._id;

    const tempReaction = {
      stream: streamId,
      user: userId,
      type: type || "heart",
      _id: Date.now(),
    };

    if (!reactionBuffer[streamId]) reactionBuffer[streamId] = { likes: 0 };
    if (type === "like") reactionBuffer[streamId].likes += 1;

    res.status(201).json(tempReaction);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Không thể gửi reaction" });
  }
};

export const getReactionsByStream = async (req, res) => {
  try {
    const { streamId } = req.params;
    const reactions = await Reaction.find({ stream: streamId }).populate(
      "user",
      "username avatar"
    );
    res.json(reactions);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Không thể lấy reaction" });
  }
};

export const batchSaveReactions = async () => {
  try {
    for (const streamId in reactionBuffer) {
      const increment = reactionBuffer[streamId].likes;
      if (increment > 0) {
        await Stream.findByIdAndUpdate(streamId, { $inc: { likes: increment } });
        reactionBuffer[streamId].likes = 0;
      }
    }
  } catch (err) {
    console.error("Error batch saving reactions:", err);
  }
};
