import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, Trash2, Check } from "lucide-react";

const CameraPage = () => {
  const videoRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const [stream, setStream] = useState(null);
  const [recording, setRecording] = useState(false);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState("60s");
  const [progress, setProgress] = useState(0);
  const [totalDuration, setTotalDuration] = useState(0);
  const [segments, setSegments] = useState([]);
  const [showUploadButton, setShowUploadButton] = useState(true);
  const navigate = useNavigate();

  const getDuration = () => {
    switch (mode) {
      case "15s":
        return 15;
      case "60s":
        return 60;
      case "10m":
        return 600;
      default:
        return 0;
    }
  };
  const maxDuration = getDuration();




  useEffect(() => {
    let interval;
    if (recording && !paused) {
      interval = setInterval(() => {
        if (videoRef.current?.dataset.startTime) {
          const elapsed =
            (Date.now() - Number(videoRef.current.dataset.startTime)) / 1000;
          const currentProgress = ((totalDuration + elapsed) / maxDuration) * 100;
          setProgress(Math.min(currentProgress, 100));

          // ⛔ Tự dừng nếu đạt thời gian tối đa
          if (totalDuration + elapsed >= maxDuration) {
            stopRecording();
            clearInterval(interval);
          }
        }
      }, 100); // cập nhật mỗi 0.1 giây
    } else {
      clearInterval(interval);
    }

    return () => clearInterval(interval);
  }, [recording, paused, totalDuration, maxDuration]);

  useEffect(() => {
    const initCamera = async () => {
      try {
        const userStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });
        setStream(userStream);
        if (videoRef.current) videoRef.current.srcObject = userStream;
      } catch (err) {
        alert("Không thể truy cập camera: " + err.message);
      }
    };
    initCamera();
    return () => {
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const startRecording = () => {
    if (!stream || recording) return;
    chunksRef.current = [];
    const recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.start(100);
    mediaRecorderRef.current = recorder;
    videoRef.current.dataset.startTime = Date.now();
    setRecording(true);
    setPaused(false);
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current && recording && !paused) {
      mediaRecorderRef.current.pause();
      setPaused(true);
      const elapsed = (Date.now() - Number(videoRef.current.dataset.startTime)) / 1000;
      setTotalDuration((prev) => {
        const newTotal = prev + elapsed;
        setProgress((newTotal / maxDuration) * 100);
        setSegments((prevSeg) => [...prevSeg, newTotal]);
        return newTotal;
      });
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current && paused) {
      if (totalDuration >= maxDuration) {
        stopRecording();
        return;
      }
      mediaRecorderRef.current.resume();
      videoRef.current.dataset.startTime = Date.now();
      setPaused(false);
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current) {
      if (paused) resumeRecording();
      mediaRecorderRef.current.stop();
      setRecording(false);
      setPaused(false);
    }
  };

  const toggleRecording = () => {
    if (!recording) {
      setShowUploadButton(false);
      startRecording();
    } else if (!paused) pauseRecording();
    else resumeRecording();
  };

  const undoLastSegment = () => {
    if (segments.length === 0) return;
    const newSegs = [...segments];
    newSegs.pop();
    const newDuration = newSegs.length > 0 ? newSegs[newSegs.length - 1] : 0;
    setSegments(newSegs);
    setTotalDuration(newDuration);
    setProgress((newDuration / maxDuration) * 100);
  };

  const handleConfirm = () => {
    stopRecording();
    const finalBlob = new Blob(chunksRef.current, { type: "video/webm" });
    const file = new File([finalBlob], "merged-video.webm", { type: "video/webm" });
    navigate("/upload-detail", { state: { files: [file] } });
  };

  const capturePhoto = async () => {
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg"));
    const file = new File([blob], "photo.jpg", { type: "image/jpeg" });
    navigate("/upload-detail", { state: { files: [file] } });
  };

  const handleFileUpload = (e) => {
    const files = e.target.files;
    if (files?.length > 0) {
      navigate("/upload-detail", { state: { files: Array.from(files) } });
    }
  };

  return (
    <div className="relative flex flex-col items-center justify-center min-h-screen bg-black text-white overflow-hidden">
      {/* 🎥 Video Preview */}
      <video
        ref={videoRef}
        autoPlay
        playsInline
        className="w-full h-full object-cover absolute top-0 left-0 z-0"
      />

      {/* 📤 Upload góc phải */}
      <label className="absolute top-6 right-6 z-10 bg-white/10 backdrop-blur-md hover:bg-white/20 text-white px-4 py-2 rounded-full flex items-center gap-2 cursor-pointer transition-all">
        <Upload className="w-5 h-5" />
        <span className="hidden sm:block text-sm">Tải lên</span>
        <input
          type="file"
          accept="video/*,image/*"
          multiple
          className="hidden"
          onChange={handleFileUpload}
        />
      </label>

      {/* ⏱ Progress Bar */}
      <div className="absolute bottom-32 w-3/4 h-2 bg-white/30 rounded-full overflow-hidden backdrop-blur-sm z-10">
        <div
          className="h-full bg-gradient-to-r from-pink-500 via-red-500 to-orange-500 transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* 🎬 Mode selector */}
      <div className="absolute bottom-40 flex gap-4 z-10">
        {[
          { label: "10 phút", value: "10m" },
          { label: "60s", value: "60s" },
          { label: "15s", value: "15s" },
          { label: "ẢNH", value: "photo" },
        ].map((item) => (
          <button
            key={item.value}
            onClick={() => {
              if (!recording) {
                setMode(item.value);
                setProgress(0);
                setTotalDuration(0);
                setSegments([]);
              }
            }}
            className={`px-4 py-1 rounded-full text-sm font-semibold transition-all ${
              mode === item.value
                ? "bg-white text-black shadow-md"
                : "text-gray-300 hover:text-white"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* 🎛️ Nút điều khiển */}
      {/* <div className="absolute bottom-10 flex items-center gap-6 z-10">
        {mode === "photo" ? (
          <button
            onClick={capturePhoto}
            className="w-20 h-20 rounded-full border-[5px] border-white flex items-center justify-center shadow-lg"
          >
            <div className="w-14 h-14 bg-blue-500 rounded-full" />
          </button>
        ) : (
          <button
            onClick={toggleRecording}
            className={`relative w-20 h-20 rounded-full border-[5px] border-white flex items-center justify-center shadow-lg transition-transform ${
              recording ? "scale-105 animate-pulse" : "hover:scale-105"
            }`}
          >
            <div
              className={`w-14 h-14 rounded-full transition-all ${
                paused
                  ? "bg-yellow-400"
                  : recording
                  ? "bg-green-500"
                  : "bg-red-600"
              }`}
            />
          </button>
        )}

        {segments.length > 0 && paused && mode !== "photo" && (
          <>
            <button
              onClick={undoLastSegment}
              className="flex items-center gap-1 bg-white/20 hover:bg-white/30 px-4 py-2 rounded-full text-sm backdrop-blur-md transition-all"
            >
              <Trash2 className="w-4 h-4" /> 
            </button>
            <button
              onClick={handleConfirm}
              className="flex items-center gap-1 bg-pink-600 hover:bg-pink-700 px-4 py-2 rounded-full text-sm transition-all"
            >
              <Check className="w-4 h-4" /> 
            </button>
          </>
        )}
      </div> */}
{/* 🎛️ Nút điều khiển */}
<div className="absolute bottom-10 flex items-center gap-6 z-10">

  {/* 🗂️ Nút tải video bên trái nút quay */}
  {mode !== "photo" && !recording && (
    <label className="flex items-center gap-2 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-full cursor-pointer text-sm backdrop-blur-md transition-all">
      <Upload className="w-5 h-5" />
      
      <input
        type="file"
        accept="video/*"
        className="hidden"
        onChange={handleFileUpload}
      />
    </label>
  )}

  {/* 🔴 Nút quay / chụp */}
  {mode === "photo" ? (
    <button
      onClick={capturePhoto}
      className="w-20 h-20 rounded-full border-[5px] border-white flex items-center justify-center shadow-lg"
    >
      <div className="w-14 h-14 bg-blue-500 rounded-full" />
    </button>
  ) : (
    <button
      onClick={toggleRecording}
      className={`relative w-20 h-20 rounded-full border-[5px] border-white flex items-center justify-center shadow-lg transition-transform ${
        recording ? "scale-105 animate-pulse" : "hover:scale-105"
      }`}
    >
      <div
        className={`w-14 h-14 rounded-full transition-all ${
          paused
            ? "bg-yellow-400"
            : recording
            ? "bg-green-500"
            : "bg-red-600"
        }`}
      />
    </button>
  )}

  {/* 🧹 & ✅ Nút xóa / xác nhận */}
  {segments.length > 0 && paused && mode !== "photo" && (
    <>
      <button
        onClick={undoLastSegment}
        className="flex items-center gap-1 bg-white/20 hover:bg-white/30 px-4 py-2 rounded-full text-sm backdrop-blur-md transition-all"
      >
        <Trash2 className="w-4 h-4" />
      </button>
      <button
        onClick={handleConfirm}
        className="flex items-center gap-1 bg-pink-600 hover:bg-pink-700 px-4 py-2 rounded-full text-sm transition-all"
      >
        <Check className="w-4 h-4" />
      </button>
    </>
  )}
</div>

      {/* 🔙 Back */}
      <button
        onClick={() => navigate(-1)}
        className="absolute top-6 left-6 bg-white/10 hover:bg-white/20 px-3 py-1 rounded-full backdrop-blur-md z-10"
      >
        ←
      </button>

      {/* Upload dưới (chỉ hiện khi chưa quay) */}
      {/* {showUploadButton && (
        <label className="absolute bottom-48 z-10 bg-white/10 hover:bg-white/20 px-4 py-2 rounded-full cursor-pointer text-sm backdrop-blur-md">
          <input
            type="file"
            accept="video/*"
            className="hidden"
            onChange={handleFileUpload}
          />
          Tải video có sẵn
        </label>
      )} */}
    </div>
  );
};

export default CameraPage;
