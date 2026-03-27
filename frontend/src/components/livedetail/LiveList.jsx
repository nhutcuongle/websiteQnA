import React from "react";
import LiveCard from "./LiveCard";

export default function LiveList({ streams = [], small = false }) {
  if (small)
    return (
      <div className="flex overflow-x-auto gap-3 px-3 py-3 bg-black/40">
        {streams.map((s) => (
          <LiveCard key={s._id} stream={s} small />
        ))}
      </div>
    );

  return (
    <div className="grid grid-cols-4 gap-4 p-4">
      {streams.map((s) => (
        <LiveCard key={s._id} stream={s} />
      ))}
    </div>
  );
}
