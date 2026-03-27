import React from "react";
import { Link } from "react-router-dom";

export default function LiveCard({ stream, small }) {
  return (
    <Link
      to={`/live/${stream._id}`}
      className={`relative rounded overflow-hidden bg-black ${
        small ? "w-40 h-56" : "w-full h-72"
      }`}
    >
      {/* Hiển thị avatar của host */}
      <img
        src={stream.host?.avatar || "/default-avatar.png"}
        alt={stream.host?.name || "Host avatar"}
        className="w-full h-full object-cover"
      />

      <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-black/80 to-transparent p-2">
        <p className="text-sm font-semibold">{stream.title}</p>
      </div>
    </Link>
  );
}
