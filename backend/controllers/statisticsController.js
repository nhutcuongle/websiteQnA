import User from "../models/User.js";
import Question from "../models/Question.js";
import Answer from "../models/Answer.js";
import Vote from "../models/Vote.js";

const getTimeGroup = (type) => {
  switch (type) {
    case "week": return { $week: "$createdAt" };
    case "month": return { $month: "$createdAt" };
    case "year": return { $year: "$createdAt" };
    default: return { $dayOfMonth: "$createdAt" };
  }
};

export const getStats = async (req, res) => {
  try {
    const [totalUsers, totalQuestions, pendingQuestions, totalAnswers, totalVotes] =
      await Promise.all([
        User.countDocuments(),
        Question.countDocuments(),
        Question.countDocuments({ approved: false }),
        Answer.countDocuments(),
        Vote.countDocuments()
      ]);

    res.status(200).json({
      totalUsers,
      totalQuestions,
      pendingQuestions,
      totalAnswers,
      totalVotes
    });
  } catch (err) {
    res.status(500).json({ message: "Lỗi khi lấy thống kê.", error: err.message });
  }
};
export const getQuestionsByTime = async (req, res) => {
  try {
    const { type = "week" } = req.query;
    const groupId = getTimeGroup(type);

    const data = await Question.aggregate([
      {
        $group: {
          _id: groupId,
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json(data);
  } catch (err) {
    res.status(500).json({ message: "Lỗi thống kê bài viết.", error: err.message });
  }
};
export const getUsersByTime = async (req, res) => {
  try {
    const { type = "week" } = req.query;
    const groupId = getTimeGroup(type);

    const data = await User.aggregate([
      {
        $group: {
          _id: groupId,
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json(data);
  } catch (err) {
    res.status(500).json({ message: "Lỗi thống kê người dùng.", error: err.message });
  }
};
export const getUserRoleDistribution = async (req, res) => {
  try {
    const data = await User.aggregate([
      {
        $group: {
          _id: "$role",
          count: { $sum: 1 }
        }
      }
    ]);

    res.json(data);
  } catch (err) {
    res.status(500).json({ message: "Lỗi thống kê vai trò người dùng.", error: err.message });
  }
};
export const getVotesByTime = async (req, res) => {
  try {
    const { type = "week" } = req.query;
    const groupId = getTimeGroup(type);

    const data = await Vote.aggregate([
      {
        $group: {
          _id: groupId,
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json(data);
  } catch (err) {
    res.status(500).json({ message: "Lỗi thống kê vote.", error: err.message });
  }
};
export const getTopUsersByQuestions = async (req, res) => {
  try {
    const data = await Question.aggregate([
      {
        $group: {
          _id: "$author",
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: 5 },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user"
        }
      },
      {
        $unwind: "$user"
      },
      {
        $project: {
          _id: 0,
          username: "$user.username",
          count: 1
        }
      }
    ]);

    res.json(data);
  } catch (err) {
    res.status(500).json({ message: "Lỗi thống kê top user.", error: err.message });
  }
};
