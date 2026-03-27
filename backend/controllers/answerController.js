import Answer from "../models/Answer.js";
import Question from "../models/Question.js";
import Notification from "../models/Notification.js";
import { containsFilteredWord } from "../utils/checkFilteredWords.js";

export const createAnswer = async (req, res) => {
  try {
    // 🚫 Kiểm tra quyền trả lời
    if (!req.user.canAnswer) {
      return res
        .status(403)
        .json({ message: "Tài khoản của bạn đã bị cấm trả lời." });
    }

    const { questionId, content, images, parentAnswer } = req.body;
    const author = req.user.id;

    const question = await Question.findById(questionId).populate("author");
    if (!question || !question.approved)
      return res
        .status(404)
        .json({ message: "Bài viết không tồn tại hoặc chưa được duyệt." });

    const hasBannedWords = await containsFilteredWord(content);

    const newAnswer = new Answer({
      content,
      images,
      author,
      question: questionId,
      parentAnswer: parentAnswer || null,
      approved: !hasBannedWords,
    });

    await newAnswer.save();

    const io = req.app.get("io");

    // ✅ Luôn populate sau khi lưu
    const populatedAnswer = await Answer.findById(newAnswer._id).populate(
      "author",
      "username avatar identifier"
    );

    if (!hasBannedWords) {
      // GỬI THÔNG BÁO CHO NGƯỜI HỎI (nếu là trả lời chính)
      if (!parentAnswer) {
        const notify = new Notification({
          user: question.author._id,
          message: `Bài viết "${question.title}" đã có câu trả lời mới.`,
          link: `/questions/${question._id}`,
        });
        await notify.save();

        io.to(question.author._id.toString()).emit("new_answer", {
          message: notify.message,
          link: notify.link,
        });
      }

      // GỬI THÔNG BÁO CHO NGƯỜI ĐƯỢC PHẢN HỒI
      if (parentAnswer) {
        const parent = await Answer.findById(parentAnswer).populate("author");
        if (
          parent &&
          parent.author &&
          parent.author._id.toString() !== author.toString()
        ) {
          const notifyReply = new Notification({
            user: parent.author._id,
            message: `Phản hồi mới cho câu trả lời của bạn trong bài viết "${question.title}".`,
            link: `/questions/${question._id}`,
          });
          await notifyReply.save();

          io.to(parent.author._id.toString()).emit("new_answer", {
            message: notifyReply.message,
            link: notifyReply.link,
            sender: {
              _id: populatedAnswer.author._id,
              username: populatedAnswer.author.username,
              identifier: populatedAnswer.author.identifier,
              avatar: populatedAnswer.author.avatar,
            },
            type: "reply",
          });
        }
      }

      // GỬI PUBLIC CHO ROOM BÀI VIẾT
      io.to(questionId).emit("new_answer_public", {
        _id: populatedAnswer._id,
        content: populatedAnswer.content,
        images: populatedAnswer.images,
        parentAnswer: populatedAnswer.parentAnswer,
        author: {
          _id: populatedAnswer.author._id,
          username: populatedAnswer.author.username || "Ẩn danh",
          avatar: populatedAnswer.author.avatar,
          identifier: populatedAnswer.author.identifier,
        },
        createdAt: populatedAnswer.createdAt,
        question: questionId,
      });

      return res.status(201).json({
        message: "Trả lời đã được đăng thành công.",
        answer: populatedAnswer,
      });
    }

    // ✅ Nếu có từ cấm: vẫn trả về answer đã populate (fix lỗi thiếu identifier)
    return res.status(201).json({
      message: "Trả lời đã gửi và đang chờ kiểm duyệt.",
      answer: populatedAnswer,
    });
  } catch (err) {
    console.error("❌ Lỗi tạo trả lời:", err);
    res
      .status(500)
      .json({ message: "Lỗi khi gửi trả lời.", error: err.message });
  }
};

// ✅ HÀM MỚI: Lấy tất cả câu trả lời đã được duyệt theo bài viết
export const getAnswersByQuestion = async (req, res) => {
  try {
    const { questionId } = req.params;

    const answers = await Answer.find({
      question: questionId,
      approved: true,
    })
      .populate("author", "username avatar identifier")
      .sort({ createdAt: 1 });

    res.json({ answers });
  } catch (err) {
    console.error("❌ Lỗi lấy danh sách câu trả lời:", err);
    res.status(500).json({ message: "Lỗi server", error: err.message });
  }
};
