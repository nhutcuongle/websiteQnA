import { useEffect, useState } from "react";

export default function CameraControlPanel({ localStream, onStreamUpdated, onScreenShare }) {
  const [cameras, setCameras] = useState([]);
  const [mics, setMics] = useState([]);
  const [selectedCamera, setSelectedCamera] = useState("");
  const [selectedMic, setSelectedMic] = useState("");

  // Lấy danh sách thiết bị sau khi người dùng cấp quyền
  const loadDevices = async () => {
    const devices = await navigator.mediaDevices.enumerateDevices();
    setCameras(devices.filter(d => d.kind === "videoinput"));
    setMics(devices.filter(d => d.kind === "audioinput"));
  };

  useEffect(() => {
    loadDevices();
    navigator.mediaDevices.addEventListener("devicechange", loadDevices);
    return () => navigator.mediaDevices.removeEventListener("devicechange", loadDevices);
  }, []);

  // Helper: replace track đúng chuẩn WebRTC
  const replaceTrack = (newTrack, kind) => {
    const stream = localStream.current;
    const oldTrack = stream.getTracks().find(t => t.kind === kind);
    if (oldTrack) oldTrack.stop();
    stream.removeTrack(oldTrack);
    stream.addTrack(newTrack);
    onStreamUpdated?.();
  };

  const changeCamera = async (id) => {
    setSelectedCamera(id);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: id },
        audio: false,
      });
      replaceTrack(stream.getVideoTracks()[0], "video");
    } catch (err) {
      console.error("Camera switch error:", err);
    }
  };

  const changeMic = async (id) => {
    setSelectedMic(id);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: { deviceId: id },
      });
      replaceTrack(stream.getAudioTracks()[0], "audio");
    } catch (err) {
      console.error("Mic switch error:", err);
    }
  };

  const handleShareScreen = async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false,
      });
      replaceTrack(stream.getVideoTracks()[0], "video");
      stream.getVideoTracks()[0].onended = () => loadDevices(); // khi user dừng chia sẻ
      onScreenShare?.();
    } catch (err) {
      console.error("Screen share canceled");
    }
  };

  return (
    <div className="p-3 border rounded-xl bg-gray-50 mb-4">
      <h3 className="font-semibold mb-3">Camera & Micro</h3>

      {/* Camera selector */}
      <div className="mb-3">
        <label className="block mb-1 text-sm">Camera</label>
        <select
          value={selectedCamera}
          onChange={(e) => changeCamera(e.target.value)}
          className="w-full p-2 border rounded"
        >
          {cameras.map(cam => (
            <option key={cam.deviceId} value={cam.deviceId}>
              {cam.label || "Camera không tên"}
            </option>
          ))}
        </select>
      </div>

      {/* Mic selector */}
      <div className="mb-3">
        <label className="block mb-1 text-sm">Micro</label>
        <select
          value={selectedMic}
          onChange={(e) => changeMic(e.target.value)}
          className="w-full p-2 border rounded"
        >
          {mics.map(mic => (
            <option key={mic.deviceId} value={mic.deviceId}>
              {mic.label || "Mic không tên"}
            </option>
          ))}
        </select>
      </div>

      {/* Screen share */}
      <button
        className="w-full bg-blue-500 text-white rounded p-2 hover:bg-blue-600"
        onClick={handleShareScreen}
      >
        Chia sẻ màn hình
      </button>
    </div>
  );
}
