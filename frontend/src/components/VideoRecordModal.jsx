import { useRef, useState } from "react";
import { X, Camera, Upload, ArrowRight } from "lucide-react";
import videoService from "../../services/videoService";

export default function VideoRecordModal({ onClose, token }) {
  const videoRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const [recording, setRecording] = useState(false);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [duration, setDuration] = useState(15);
  const [step, setStep] = useState(1); // 1 = quay/chọn, 2 = đăng
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);

  // 🎥 Quay video
  const handleStartRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });
    videoRef.current.srcObject = stream;
    const recorder = new MediaRecorder(stream);
    const chunks = [];

    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: "video/mp4" });
      setRecordedBlob(blob);
      videoRef.current.src = URL.createObjectURL(blob);
      videoRef.current.srcObject = null;
      setStep(2);
    };

    recorder.start();
    setRecording(true);
    mediaRecorderRef.current = recorder;

    // ⏱️ Dừng sau thời gian đã chọn
    setTimeout(() => {
      recorder.stop();
      stream.getTracks().forEach((t) => t.stop());
      setRecording(false);
    }, duration * 1000);
  };

  // 📁 Chọn video hoặc ảnh
  const handleSelectFile = (e) => {
    const files = e.target.files;
    if (files.length === 1 && files[0].type.startsWith("video/")) {
      setSelectedFile(files[0]);
      setStep(2);
    } else if (files.length > 1) {
      // nhiều ảnh (future feature)
      alert("Tính năng thước phim từ ảnh sẽ sớm ra mắt!");
    }
  };

  // 🚀 Upload lên server
  const handleUpload = async () => {
    const fileToUpload = recordedBlob || selectedFile;
    if (!fileToUpload) return alert("Chưa có video để tải lên");

    const formData = new FormData();
    formData.append("video", fileToUpload);
    formData.append("description", description);

    try {
      setLoading(true);
      await videoService.upload(formData, token);
      alert("🎉 Đăng video thành công!");
      onClose();
    } catch (err) {
      console.error(err);
      alert("Lỗi khi upload video");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
      <div className="bg-white rounded-2xl p-5 w-[420px] text-center relative">
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-500 hover:text-black"
        >
          <X size={22} />
        </button>

        {step === 1 && (
          <>
            <h2 className="text-lg font-semibold mb-4">🎬 Quay hoặc tải video</h2>

            {/* Bộ chọn thời lượng */}
            <div className="flex justify-center gap-3 mb-4">
              {[15, 20, 30, 60].map((t) => (
                <button
                  key={t}
                  onClick={() => setDuration(t)}
                  className={`px-3 py-1 rounded-full border ${
                    duration === t
                      ? "bg-blue-500 text-white"
                      : "hover:bg-gray-100"
                  }`}
                >
                  {t}s
                </button>
              ))}
            </div>

            {/* Video preview */}
            <div className="w-full h-64 bg-black rounded-xl mb-3 flex items-center justify-center overflow-hidden">
              <video
                ref={videoRef}
                className="w-full h-full object-contain"
                autoPlay
                muted
                playsInline
              />
            </div>

            {/* Nút quay */}
            <button
              onClick={handleStartRecording}
              disabled={recording}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-full flex items-center justify-center gap-2 mb-3 w-full"
            >
              <Camera size={20} />
              {recording ? "Đang quay..." : `Quay ${duration}s`}
            </button>

            {/* Hoặc tải lên */}
            <label className="bg-gray-200 hover:bg-gray-300 cursor-pointer px-4 py-2 rounded-full flex items-center justify-center gap-2 mb-3 w-full">
              <Upload size={20} />
              <span>Tải lên video hoặc ảnh</span>
              <input
                type="file"
                accept="video/*,image/*"
                multiple
                className="hidden"
                onChange={handleSelectFile}
              />
            </label>
          </>
        )}

        {step === 2 && (
          <>
            <h2 className="text-lg font-semibold mb-3">📝 Đăng video</h2>
            <video
              src={
                recordedBlob
                  ? URL.createObjectURL(recordedBlob)
                  : URL.createObjectURL(selectedFile)
              }
              controls
              className="w-full mb-3 rounded-xl"
            />

            <textarea
              placeholder="Mô tả video..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2 border rounded-md mb-3"
            />

            <button
              onClick={handleUpload}
              disabled={loading}
              className="bg-blue-500 text-white px-4 py-2 rounded-md w-full"
            >
              {loading ? "Đang tải..." : "Đăng video"}
            </button>

            <button
              onClick={() => setStep(1)}
              className="mt-2 text-gray-500 hover:underline flex items-center justify-center gap-1 text-sm"
            >
              <ArrowRight size={16} className="rotate-180" /> Quay / chọn lại
            </button>
          </>
        )}
      </div>
    </div>
  );
}
