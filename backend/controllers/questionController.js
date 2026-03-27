import Question from "../models/Question.js";
import { containsFilteredWord } from "../utils/checkFilteredWords.js";
import Answer from "../models/Answer.js";
import Vote from "../models/Vote.js";
import SavedQuestion from "../models/SavedQuestion.js";
import { enrichQuestions } from "../utils/enrichQuestions.js";
import { processHashtags } from "../utils/hashtagUtils.js";
import User from "../models/User.js";
import Hashtag from "../models/Hashtag.js";
import Follow from "../models/Follow.js";
import Notification from "../models/Notification.js";
import { containsBannedHashtag } from "../utils/checkHashtagBan.js";

export const createQuestion = async (req, res) => {
  try {
    console.log("📥 [CREATE] Body:", req.body);
    console.log("👤 [CREATE] User:", req.user);

    // 🚫 Kiểm tra quyền đặt bài viết
    if (!req.user.canAsk) {
      return res
        .status(403)
        .json({ message: "Tài khoản của bạn đã bị cấm đặt bài viết." });
    }

    const { title, content, images = [], hashtags = [] } = req.body;
    const author = req.user.id;

    const hasBannedWords = await containsFilteredWord(title + " " + content);
    const hasBannedHashtags = await containsBannedHashtag(hashtags); // ➕ kiểm tra hashtag

    console.log("🚫 [CREATE] containsFilteredWord:", hasBannedWords);
    console.log("🚫 [CREATE] containsBannedHashtags:", hasBannedHashtags);

    const hashtagIds = await processHashtags(hashtags);
    console.log("🏷️ [CREATE] Hashtag IDs:", hashtagIds);

    const shouldPending = hasBannedWords || hasBannedHashtags;

    // Kiểm tra bài viết đã tồn tại trong danh sách chờ duyệt
    if (shouldPending) {
      const existing = await Question.findOne({
        title,
        content,
        author,
        approved: false,
      });
      if (existing) {
        console.log("⚠️ [CREATE] Duplicate pending question:", existing._id);
        return res.status(202).json({
          message: "Nội dung hoặc hashtag bị cấm, bài viết đang chờ kiểm duyệt.",
          question: existing,
        });
      }
    }

    const newQuestion = new Question({
      title,
      content,
      images,
      hashtags: hashtagIds,
      author,
      approved: !shouldPending,
    });

    console.log("📄 [CREATE] New question (before save):", newQuestion);
    await newQuestion.save();
    console.log("✅ [CREATE] Question saved:", newQuestion._id);

    // 🔔 Gửi realtime + lưu thông báo
    const io = req.app.get("io");
    if (!io) console.warn("⚠️ [CREATE] io is undefined");

    const followers = await Follow.find({ following: author }).populate(
      "follower"
    );
    console.log("👥 [CREATE] Number of followers:", followers.length);

    const authorData = await User.findById(author);
    const identifier =
      authorData.identifier || authorData.username || "Người dùng";

    for (const { follower } of followers) {
      const message = `${identifier} đã đăng một bài viết mới`;
      const link = `/questions/${newQuestion._id}`;

      io?.to(follower._id.toString()).emit("new_question", {
        type: "new_question",
        identifier,
        questionId: newQuestion._id,
        message,
        link,
      });

      await Notification.create({
        user: follower._id,
        sender: author,
        type: "new_question",
        message,
        link,
        read: false,
      });
    }

    return res.status(shouldPending ? 202 : 201).json({
      message: shouldPending
        ? "Nội dung hoặc hashtag bị cấm, bài viết đang chờ kiểm duyệt."
        : "Bài viết đã được đăng thành công.",
      question: newQuestion,
    });
  } catch (err) {
    console.error("❌ [CREATE] Lỗi khi tạo bài viết:", err);
    res.status(500).json({
      message: "Lỗi khi tạo bài viết.",
      error: err.message,
    });
  }
};
export const deleteQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);
    if (!question) {
      return res.status(404).json({ message: "Không tìm thấy bài viết." });
    }

    if (question.author.toString() !== req.user.id) {
      return res
        .status(403)
        .json({ message: "Bạn không có quyền xóa bài viết này." });
    }

    // Xoá bài viết
    await Question.deleteOne({ _id: question._id });

    // Xoá các dữ liệu liên quan (nếu cần)
    await Answer.deleteMany({ question: question._id });
    await Vote.deleteMany({ targetId: question._id, targetType: "question" });
    await SavedQuestion.deleteMany({ question: question._id });

    res.json({ message: "Đã xóa bài viết." });
  } catch (err) {
    console.error("❌ Lỗi khi xóa bài viết:", err);
    res
      .status(500)
      .json({ message: "Lỗi khi xóa bài viết.", error: err.message });
  }
};
export const getAllQuestions = async (req, res) => {
  try {
    const userId = req.user?._id;

    // Lấy page & limit từ query params
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const skip = (page - 1) * limit;

    // Tổng số bài viết để tính phân trang
    const totalQuestions = await Question.countDocuments({
      approved: true,
      isHidden: false,
    });

    // Truy vấn bài viết theo phân trang
    const questions = await Question.find({ approved: true, isHidden: false })
      .populate("author", "username avatar identifier")
      .populate("hashtags", "name")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    const questionsWithStats = await Promise.all(
      questions.map(async (q) => {
        const [answerCount, upvotes, downvotes] = await Promise.all([
          Answer.countDocuments({ question: q._id, approved: true }),
          Vote.countDocuments({
            targetType: "question",
            targetId: q._id,
            voteType: "up",
          }),
          Vote.countDocuments({
            targetType: "question",
            targetId: q._id,
            voteType: "down",
          }),
        ]);

        let userVote = null;
        let savedByUser = false;

        if (userId) {
          const [existingVote, saved] = await Promise.all([
            Vote.findOne({
              targetType: "question",
              targetId: q._id,
              user: userId,
            }),
            SavedQuestion.findOne({ user: userId, question: q._id }),
          ]);

          userVote = existingVote?.voteType || null;
          savedByUser = !!saved;
        }

        return {
          ...q.toObject(),
          answerCount,
          upvotes,
          downvotes,
          userVote,
          savedByUser,
        };
      })
    );

    const totalPages = Math.ceil(totalQuestions / limit);

    res.status(200).json({
      questions: questionsWithStats,
      pagination: {
        totalQuestions,
        totalPages,
        currentPage: page,
        limit,
      },
    });
  } catch (err) {
    console.error("❌ Lỗi khi lấy danh sách bài viết:", err);
    res.status(500).json({ message: "Lỗi máy chủ", error: err.message });
  }
};

export const getQuestionById = async (req, res) => {
  try {
    const userId = req.user?._id;

    const question = await Question.findById(req.params.id)
      .populate("author", "username avatar identifier")
      .populate("hashtags", "name");

    if (!question || !question.approved) {
      console.warn(
        "❌ Không tìm thấy hoặc bài viết chưa được duyệt:",
        req.params.id
      );
      return res.status(404).json({ message: "Không tìm thấy bài viết" });
    }

    const [rawAnswers, upvotes, downvotes] = await Promise.all([
      Answer.find({ question: question._id, approved: true })
        .populate("author", "username avatar identifier")
        .sort({ createdAt: 1 })
        .lean(),
      Vote.countDocuments({
        targetType: "question",
        targetId: question._id,
        voteType: "up",
      }),
      Vote.countDocuments({
        targetType: "question",
        targetId: question._id,
        voteType: "down",
      }),
    ]);

    console.log("✅ Tổng số câu trả lời:", rawAnswers.length);

    let userVote = null;
    let savedByUser = false;

    if (userId) {
      const [existingVote, saved] = await Promise.all([
        Vote.findOne({
          targetType: "question",
          targetId: question._id,
          user: userId,
        }),
        SavedQuestion.findOne({ user: userId, question: question._id }),
      ]);

      userVote = existingVote?.voteType || null;
      savedByUser = !!saved;

      console.log("👤 userVote for question:", userVote);
      console.log("🔖 savedByUser:", savedByUser);
    }

    // === Xử lý vote cho từng answer ===
    const answerIds = rawAnswers.map((a) => a._id);

    let answerVotes = [];
    if (answerIds.length > 0) {
      answerVotes = await Vote.find({
        targetType: "answer",
        targetId: { $in: answerIds },
      }).lean();
    }

    console.log("🔢 Tổng số votes cho các câu trả lời:", answerVotes.length);

    const answerVoteMap = {};
    answerVotes.forEach((vote) => {
      const id = vote.targetId.toString();
      if (!answerVoteMap[id]) answerVoteMap[id] = [];
      answerVoteMap[id].push(vote);
    });

    // Gom children theo parentId
    const childAnswersMap = {};
    rawAnswers.forEach((a) => {
      if (a.parentAnswer) {
        const parentId = a.parentAnswer.toString();
        if (!childAnswersMap[parentId]) childAnswersMap[parentId] = [];
        childAnswersMap[parentId].push(a);
      }
    });

    // === Đệ quy enrich answer ===
    const enrichAnswer = (answer) => {
      const votes = answerVoteMap[answer._id.toString()] || [];
      const upvotes = votes.filter((v) => v.voteType === "up").length;
      const downvotes = votes.filter((v) => v.voteType === "down").length;
      const userVote =
        userId &&
        votes.find((v) => v.user.toString() === userId.toString())?.voteType;

      const children = (childAnswersMap[answer._id.toString()] || []).map(
        enrichAnswer
      );

      return {
        ...answer,
        upvotes,
        downvotes,
        userVote: userVote || null,
        children,
      };
    };

    const parentAnswers = rawAnswers.filter((a) => !a.parentAnswer);
    const enrichedAnswers = parentAnswers.map(enrichAnswer);

    console.log("✅ Trả về:", enrichedAnswers.length, "câu trả lời cấp 1");

    res.json({
      ...question.toObject(),
      answers: enrichedAnswers,
      upvotes,
      downvotes,
      userVote,
      savedByUser,
    });
  } catch (error) {
    console.error("❌ Lỗi khi lấy bài viết:", error);
    res.status(500).json({ message: "Lỗi server", error: error.message });
  }
};
export const hideQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);

    if (!question)
      return res.status(404).json({ message: "Không tìm thấy bài viết." });
    if (question.author.toString() !== req.user.id)
      return res
        .status(403)
        .json({ message: "Không được phép ẩn bài viết người khác." });

    question.isHidden = true;
    await question.save();

    res.json({ message: "Đã ẩn bài viết." });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi ẩn bài viết.", error: err.message });
  }
};
export const unhideQuestion = async (req, res) => {
  try {
    const question = await Question.findById(req.params.id);

    if (!question)
      return res.status(404).json({ message: "Không tìm thấy bài viết." });
    if (question.author.toString() !== req.user.id)
      return res
        .status(403)
        .json({ message: "Không được phép hiện bài viết người khác." });

    question.isHidden = false;
    await question.save();

    res.json({ message: "Đã hiện lại bài viết." });
  } catch (err) {
    res
      .status(500)
      .json({ message: "Lỗi khi hiện lại bài viết.", error: err.message });
  }
};
export const getMyQuestions = async (req, res) => {
  try {
    const rawQuestions = await Question.find({
      author: req.user.id,
      approved: true,
      isHidden: false,
    })
      .populate("author", "username avatar identifier")
      .populate("hashtags", "name")
      .sort({ createdAt: -1 });

    const questions = await enrichQuestions(rawQuestions, req.user.id);
    res.json(questions);
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi lấy bài viết của bạn." });
  }
};
export const getHiddenQuestions = async (req, res) => {
  try {
    const rawQuestions = await Question.find({
      author: req.user.id,
      isHidden: true,
    })
      .populate("author", "username avatar identifier")
      .populate("hashtags", "name")
      .sort({ createdAt: -1 });

    const questions = await enrichQuestions(rawQuestions, req.user.id);
    res.json(questions);
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi lấy bài viết đã ẩn." });
  }
};
export const searchQuestions = async (req, res) => {
  try {
    const {
      keyword = "",
      field = "title",
      sort = "newest",
      range = "all",
    } = req.query;
    const userId = req.user?._id;

    const query = {
      approved: true,
      isHidden: false,
    };

    // 1. Tìm theo field
    if (keyword.trim()) {
      const regex = new RegExp(keyword, "i");

      switch (field) {
        case "title":
          query.title = { $regex: regex };
          break;
        case "content":
          query.content = { $regex: regex };
          break;
        case "hashtag":
          const matchedHashtags = await Hashtag.find({ name: regex });
          query.hashtags = matchedHashtags.length
            ? { $in: matchedHashtags.map((h) => h._id) }
            : { $in: [] };
          break;
        case "user":
          const user = await User.findOne({
            $or: [{ username: regex }, { _id: keyword }],
          });
          query.author = user ? user._id : null;
          break;
        default:
          break;
      }
    }

    // 2. Lọc theo thời gian
    if (range !== "all") {
      const now = new Date();
      let fromDate = new Date();

      switch (range) {
        case "24h":
          fromDate.setHours(now.getHours() - 24);
          break;
        case "3d":
          fromDate.setDate(now.getDate() - 3);
          break;
        case "7d":
          fromDate.setDate(now.getDate() - 7);
          break;
        case "1m":
          fromDate.setMonth(now.getMonth() - 1);
          break;
      }

      query.createdAt = { $gte: fromDate };
    }

    // 3. Sắp xếp
    const sortOption = sort === "oldest" ? 1 : -1;

    // 4. Truy vấn bài viết thỏa mãn
    const questions = await Question.find(query)
      .populate("author", "username avatar identifier")
      .populate("hashtags", "name")
      .sort({ createdAt: sortOption });

    // 5. Tính thống kê cho từng bài viết
    const questionsWithStats = await Promise.all(
      questions.map(async (q) => {
        const [answerCount, upvotes, downvotes] = await Promise.all([
          Answer.countDocuments({ question: q._id, approved: true }),
          Vote.countDocuments({
            targetType: "question",
            targetId: q._id,
            voteType: "up",
          }),
          Vote.countDocuments({
            targetType: "question",
            targetId: q._id,
            voteType: "down",
          }),
        ]);

        let userVote = null;
        let savedByUser = false;

        if (userId) {
          const [existingVote, saved] = await Promise.all([
            Vote.findOne({
              targetType: "question",
              targetId: q._id,
              user: userId,
            }),
            SavedQuestion.findOne({ user: userId, question: q._id }),
          ]);
          userVote = existingVote?.voteType || null;
          savedByUser = !!saved;
        }

        return {
          ...q.toObject(),
          answerCount,
          upvotes,
          downvotes,
          userVote,
          savedByUser,
        };
      })
    );

    res.status(200).json({ questions: questionsWithStats });
  } catch (err) {
    console.error("Lỗi tìm kiếm:", err);
    res
      .status(500)
      .json({ message: "Lỗi khi tìm kiếm bài viết", error: err.message });
  }
};
export const getQuestionsByUser = async (req, res) => {
  try {
    const { userId } = req.params;
    const currentUserId = req.user?._id;

    const questions = await Question.find({
      author: userId,
      approved: true,
      isHidden: false,
    })
      .populate("author", "username avatar identifier")
      .populate("hashtags", "name")
      .sort({ createdAt: -1 });

    const questionsWithStats = await Promise.all(
      questions.map(async (q) => {
        const [answerCount, upvotes, downvotes] = await Promise.all([
          Answer.countDocuments({ question: q._id, approved: true }),
          Vote.countDocuments({
            targetType: "question",
            targetId: q._id,
            voteType: "up",
          }),
          Vote.countDocuments({
            targetType: "question",
            targetId: q._id,
            voteType: "down",
          }),
        ]);

        let userVote = null;
        let savedByUser = false;

        if (currentUserId) {
          const [existingVote, saved] = await Promise.all([
            Vote.findOne({
              targetType: "question",
              targetId: q._id,
              user: currentUserId,
            }),
            SavedQuestion.findOne({ user: currentUserId, question: q._id }),
          ]);

          userVote = existingVote?.voteType || null;
          savedByUser = !!saved;
        }

        return {
          ...q.toObject(),
          answerCount,
          upvotes,
          downvotes,
          userVote,
          savedByUser,
        };
      })
    );

    res.json(questionsWithStats);
  } catch (error) {
    res.status(500).json({ message: "Lỗi server", error: error.message });
  }
};
