// File: frontend/src/components/messages/ChatBox/ChatBoxInput.jsx
import { useEffect, useRef, useState } from "react";
import { Mic2, Square, Image, Video, Smile, Send, Check, X } from "lucide-react";
export default function ChatBoxInput({
  text,
  setText,
  onSend,
  sending,
  editingMessage,
  cancelEdit,
  onFile,
  replyingMessage,
  cancelReply,
}) {
  const isEditing = Boolean(editingMessage);

  const imageInputRef = useRef(null);
  const videoInputRef = useRef(null);

  // 🎙️ recording refs
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const [recording, setRecording] = useState(false);

  // 🔽 ADDED: timer state
  const [recordTime, setRecordTime] = useState(0);
  const timerRef = useRef(null);
  const MAX_RECORD_TIME = 90; // seconds
  // 🔼 END ADDED

  // emoji refs
  const emojiButtonRef = useRef(null);
  const pickerRef = useRef(null);
  const containerRef = useRef(null);

  const [showEmoji, setShowEmoji] = useState(false);
  const [pickerStyle, setPickerStyle] = useState({ left: 0, right: "auto" });

  const emojis = [
    "😀","😁","😂","🤣","😃","😄","😅","😆","😉","😊","🙂","🙃",
    "😍","😘","😗","😙","😚","😋","😜","🤪","😝","🤑",
    "🤔","🤨","😐","😑","😶","🙄","😏","😒",
    "😴","😪","🤤","😵","🤐","🥴",
    "😢","😭","😥","😓","😞","😔","😟","😕",
    "😡","😠","🤬","😤","😖","😣",
    "😇","🤠","🥳","🤩","😎","🤓","🧐",
    "😈","👿","👻","💀","☠️","🤖","👽",
    "👍","👎","👌","✌️","🤞","🤟","🤘","🤙",
    "👏","🙌","👐","🤲","🙏","💪","🦾",
    "❤️","🧡","💛","💚","💙","💜","🤎","🖤","🤍",
    "🔥","💯","✨","🎉","👀","💬","💤",
    "🤡","😹","🙈","🙉","🙊"
  ];

  // ---------- RECORD AUDIO ----------
  const toggleRecording = async () => {
    // 🛑 Stop recording
    if (recording) {
      mediaRecorderRef.current?.stop();
      clearInterval(timerRef.current);
      setRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);

      audioChunksRef.current = [];
      setRecordTime(0);

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        clearInterval(timerRef.current);

        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        audioChunksRef.current = [];

        onFile?.(audioBlob, { type: "audio" });
        stream.getTracks().forEach((t) => t.stop());
      };

      recorder.start();
      mediaRecorderRef.current = recorder;
      setRecording(true);

      // ⏱️ start timer
      timerRef.current = setInterval(() => {
        setRecordTime((prev) => {
          if (prev + 1 >= MAX_RECORD_TIME) {
            recorder.stop(); // auto stop at 30s
            setRecording(false);
            return prev;
          }
          return prev + 1;
        });
      }, 1000);
    } catch (err) {
      console.error("Microphone permission denied:", err);
      alert("Không thể truy cập microphone");
    }
  };

  const handleFileSelect = (e, type) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onFile?.(file, { type });
    e.target.value = "";
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSend?.({ text, editingMessage: isEditing ? editingMessage : undefined });
    setText("");
    setShowEmoji(false);
  };

  const addEmoji = (emoji) => {
    setText((prev) => (prev || "") + emoji);
  };

  // helper format mm:ss
  const formatTime = (sec) =>
    `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;

  return (
  
<form ref={containerRef} onSubmit={handleSubmit} className="p-3 border-t bg-white relative">
  {replyingMessage && (
    <div className="mb-2 p-2 bg-gray-50 rounded-lg text-sm flex justify-between items-start shadow-sm">
      <div className="flex-1 min-w-0">
        <div className="text-xs text-gray-500 mb-1">Đang trả lời</div>
        <div className="truncate font-medium text-gray-700">{replyingMessage.text || "[Media]"}</div>
      </div>
      <button
        type="button"
        onClick={cancelReply}
        className="ml-2 text-gray-400 hover:text-gray-600 transition"
        title="Hủy trả lời"
      >
        <X size={16} />
      </button>
    </div>
  )}

  <div className="flex items-center gap-2">
    <input
      ref={imageInputRef}
      type="file"
      accept="image/*"
      className="hidden"
      onChange={(e) => handleFileSelect(e, "image")}
    />
    <input
      ref={videoInputRef}
      type="file"
      accept="video/*"
      className="hidden"
      onChange={(e) => handleFileSelect(e, "video")}
    />

    <button
      type="button"
      onClick={() => imageInputRef.current.click()}
      className="p-2 rounded-full hover:bg-gray-100 transition"
      title="Chọn ảnh"
    >
      <Image size={20} />
    </button>
    <button
      type="button"
      onClick={() => videoInputRef.current.click()}
      className="p-2 rounded-full hover:bg-gray-100 transition"
      title="Chọn video"
    >
      <Video size={20} />
    </button>

    {/* MIC / RECORD */}
    <div className="flex items-center">
      <button
        type="button"
        onClick={toggleRecording}
        className={`p-2 rounded-full transition ${recording ? "bg-red-100 text-red-600" : "hover:bg-gray-100 text-gray-700"}`}
        title={recording ? "Dừng ghi âm" : "Ghi âm"}
      >
        {recording ? <Square size={20} /> : <Mic2 size={20} />}
      </button>

      {recording && (
        <span className="ml-2 text-xs font-mono text-red-500">
          {formatTime(recordTime)} / {formatTime(MAX_RECORD_TIME)}
        </span>
      )}
    </div>

    {/* EMOJI */}
    <div className="relative">
      <button
        type="button"
        onClick={() => setShowEmoji((s) => !s)}
        className="p-2 rounded-full hover:bg-gray-100 transition"
        title="Emoji"
      >
        <Smile size={20} />
      </button>
      {showEmoji && (
        <div
          ref={pickerRef}
          className="absolute bottom-full mb-2 bg-white border rounded-xl shadow-lg p-2 z-10"
          style={{
            width: 220,
            maxHeight: 4 * 32 + 3 * 8 + 8,
            overflowY: "auto",
          }}
        >
          <div className="grid gap-2" style={{ gridTemplateColumns: "repeat(6, 1fr)" }}>
            {emojis.map((em, i) => (
              <button
                key={i}
                type="button"
                onClick={() => addEmoji(em)}
                className="flex items-center justify-center rounded-full hover:bg-gray-100 transition"
                style={{ height: 32, fontSize: 18 }}
              >
                {em}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>

    {/* INPUT */}
    <input
      value={text}
      onChange={(e) => setText(e.target.value)}
      placeholder="Nhập tin nhắn..."
      className="flex-1 px-4 py-2 rounded-full border border-gray-300 focus:ring-2 focus:ring-blue-400 focus:outline-none"
    />

    {/* SUBMIT */}
    <button
      type="submit"
      disabled={sending}
      className="p-2 rounded-full bg-blue-500 text-white hover:bg-blue-600 transition disabled:opacity-50 disabled:cursor-not-allowed"
      title={isEditing ? "Chỉnh sửa" : "Gửi"}
    >
      {isEditing ? <Check size={20} /> : <Send size={20} />}
    </button>
  </div>
</form>
  );
}
