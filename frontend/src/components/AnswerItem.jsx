import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { ThumbsUp, ThumbsDown } from "lucide-react";

import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
dayjs.extend(relativeTime);

function AnswerItem({
  answer,
  user,
  questionAuthorId,
  replyInputs,
  setReplyInputs,
  handleReplySubmit,
  handleVote,
}) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const toggleReplyForm = () => setShowReplyForm((prev) => !prev);

  useEffect(() => {
    if (!answer.author?.identifier) {
      console.warn(
        "⚠️ Thiếu identifier! Hiển thị fallback bằng _id:",
        answer.author?._id
      );
    }
  }, [answer]);

  const authorIdOrIdentifier = answer.author?.identifier || answer.author?._id;
  const replyKey = answer._id;
  const replyValue = replyInputs[replyKey] || "";
  const suggestedIdentifier = answer.author?.identifier || answer.author?._id;
  const prefillContent = `@${suggestedIdentifier} `;

  const handleTextareaFocus = () => {
    if (!replyValue.startsWith(`@${suggestedIdentifier}`)) {
      setReplyInputs((prev) => ({
        ...prev,
        [replyKey]: prefillContent + (prev[replyKey] || ""),
      }));
    }
  };

  const renderContentWithMentions = (text) => {
    return text.split(/(@\w+)/g).map((part, i) => {
      if (part.startsWith("@")) {
        const username = part.slice(1);
        return (
          <Link
            key={i}
            to={`/public-profile/${username}`}
            className="text-blue-600 hover:underline"
          >
            {part}
          </Link>
        );
      }
      return <span key={i}>{part}</span>;
    });
  };

  return (
    <div className="bg-white shadow p-4 rounded mb-4">
      {/* Người trả lời */}
      <div className="flex items-start gap-3 mb-2">
        <Link to={`/public-profile/${authorIdOrIdentifier}`}>
          <img
            src={
              answer.author?.avatar?.trim() ||
              "https://www.gravatar.com/avatar?d=mp"
            }
            alt="avatar"
            className="w-10 h-10 rounded-full object-cover hover:opacity-80"
          />
        </Link>
        <div>
          <div className="flex items-center gap-2">
            <Link
              to={`/public-profile/${authorIdOrIdentifier}`}
              className="font-semibold hover:underline"
            >
              {answer.author?.username || "Ẩn danh"}
            </Link>
            <span className="text-sm text-gray-500">
              {dayjs(answer.createdAt).fromNow()}
            </span>
          </div>
          <p className="mt-1">{renderContentWithMentions(answer.content)}</p>
        </div>
      </div>

      {/* Vote */}
      <div className="flex items-center gap-3 mt-2">
        <button
          onClick={() => handleVote(answer._id, "upvote", "answer")}
          className={`flex items-center gap-1 text-sm ${
            answer.userVote === "up"
              ? "text-blue-600 font-bold"
              : "text-gray-600"
          }`}
        >
          <ThumbsUp size={16} />
          {answer.upvotes || 0}
        </button>

        <button
          onClick={() => handleVote(answer._id, "downvote", "answer")}
          className={`flex items-center gap-1 text-sm ${
            answer.userVote === "down"
              ? "text-red-600 font-bold"
              : "text-gray-600"
          }`}
        >
          <ThumbsDown size={16} />
          {answer.downvotes || 0}
        </button>
      </div>

      {/* Nút phản hồi */}
      {user && (
        <button
          className="text-blue-600 text-sm mt-2 hover:underline"
          onClick={toggleReplyForm}
        >
          {showReplyForm ? "Huỷ" : "Trả lời"}
        </button>
      )}

      {/* Form phản hồi */}
      {showReplyForm && (
        <form
          onSubmit={(e) => handleReplySubmit(e, answer._id)}
          className="mt-3"
        >
          <textarea
            className="w-full border p-2 rounded mb-2"
            placeholder="Phản hồi câu trả lời này..."
            value={replyValue}
            onFocus={handleTextareaFocus}
            onChange={(e) =>
              setReplyInputs({
                ...replyInputs,
                [replyKey]: e.target.value,
              })
            }
          />
          <button
            type="submit"
            className="bg-gray-600 text-white px-3 py-1 rounded"
          >
            Gửi phản hồi
          </button>
        </form>
      )}

      {/* Đệ quy phản hồi con */}
      {answer.children && answer.children.length > 0 && (
        <div className="ml-6 mt-4 border-l-2 border-gray-200 pl-4">
          {answer.children.map((child) => (
            <AnswerItem
              key={child._id}
              answer={child}
              user={user}
              questionAuthorId={questionAuthorId}
              replyInputs={replyInputs}
              setReplyInputs={setReplyInputs}
              handleReplySubmit={handleReplySubmit}
              handleVote={handleVote}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default AnswerItem;
