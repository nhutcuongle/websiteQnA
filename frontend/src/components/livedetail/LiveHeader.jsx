import React, { useEffect } from "react";

export default function LiveHeader({ host, viewers, totalLikes }) {
  // Log mỗi khi props thay đổi hoặc component render
  useEffect(() => {
    console.log(
      `[LiveHeader] Render -> viewers: ${viewers}, totalLikes: ${totalLikes}`
    );
  }, [viewers, totalLikes]);

  return (
    <header className="absolute top-4 left-4 flex items-center gap-3 bg-black bg-opacity-50 p-2 rounded-lg">
      <img
        src={host?.avatar || "/avatar.png"}
        className="w-12 h-12 rounded-full"
      />
      <div>
        <h3 className="font-semibold">{host?.username}</h3>
        <p className="text-sm opacity-100 bg-black/70 px-1 rounded">
          {viewers} đang xem • {totalLikes} ❤️
        </p>
      </div>
    </header>
  );
}
