import { useState } from "react";
import QuestionTabsWrapper from "./QuestionTabsWrapper";
import VideoTabs from "./VideoTabs";

export default function ProfileTabs({ isMe, userId, identifier }) {
  const [tab, setTab] = useState("questions");

  return (
    <div>
      <div className="flex gap-6 border-b border-gray-700 mb-6">
        <button
          onClick={() => setTab("questions")}
          className={tab === "questions" ? "border-b-2 border-red-500 pb-2" : "text-gray-400"}
        >
          Câu hỏi
        </button>

        <button
          onClick={() => setTab("videos")}
          className={tab === "videos" ? "border-b-2 border-red-500 pb-2" : "text-gray-400"}
        >
          Video
        </button>
      </div>

      {tab === "questions" && <QuestionTabsWrapper isMe={isMe} userId={userId} />}
{tab === "videos" && (
  <VideoTabs identifier={identifier} isMe={isMe} />
)}

    </div>
  );
}
