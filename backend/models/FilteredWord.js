import mongoose from "mongoose";

const filteredWordSchema = new mongoose.Schema({
  word: { type: String, required: true, unique: true },
  type: {
    type: String,
    enum: ["text", "hashtag"],
    default: "text",
  },
});

export default mongoose.model("FilteredWord", filteredWordSchema);
