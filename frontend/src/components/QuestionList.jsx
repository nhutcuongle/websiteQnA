import React, { useEffect, useRef, useState } from "react";
import QuestionCard from "./QuestionCard";

function QuestionList({ questions = [], fetchQuestions }) {
  const PAGE_SIZE = 6;
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const sentinelRef = useRef(null);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [questions]);

  useEffect(() => {
    if (!sentinelRef.current) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) loadMore();
        });
      },
      { root: null, rootMargin: "200px", threshold: 0.1 }
    );

    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [sentinelRef.current, questions, visibleCount]);

  const loadMore = () => {
    if (visibleCount >= questions.length) return;
    setVisibleCount((c) => Math.min(c + PAGE_SIZE, questions.length));
  };

  const visibleItems = questions.slice(0, visibleCount);
  const allLoaded = visibleCount >= questions.length;

  return (
    <div className="max-w-3xl mx-auto mt-6">

  

      {/* Danh sách bài viết */}
      <div className="space-y-6">
        {visibleItems.length === 0 ? (
          <div className="text-center text-gray-500 py-8 bg-white rounded shadow-sm">
            Chưa có bài đăng nào.
          </div>
        ) : (
          visibleItems.map((q) => (
            <QuestionCard key={q._id || q.id} question={q} />
          ))
        )}
      </div>

      {/* Sentinel để kích hoạt infinite scroll */}
      <div ref={sentinelRef} className="h-10" />

      {/* Khi hết bài */}
      {allLoaded && visibleItems.length > 0 && (
        <div className="text-center text-sm text-gray-600 mt-6 mb-6">
          Đã hết bài viết rồi
        </div>
      )}
    </div>
  );
}

export default QuestionList;
