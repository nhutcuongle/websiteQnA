import { Camera, Key } from "lucide-react"; // Dùng lucide-react cho icon đẹp và giống hình

export default function SourceSelector({ sourceType, setSourceType, handleObsSelect }) {
  return (
    <div className="w-full max-w-2xl mx-auto p-6 bg-white rounded-2xl">
      {/* Tiêu đề */}
      <div className="mb-6 flex items-center gap-2">
        <h3 className="text-lg font-medium text-gray-800">Chọn nguồn video</h3>
        <div className="w-5 h-5 rounded-full bg-gray-200 flex items-center justify-center text-xs text-gray-500">
          ?
        </div>
      </div>

      {/* Hai nút chọn nguồn */}
      <div className="grid grid-cols-2 gap-6">
        {/* Webcam */}
        <button
          onClick={() => setSourceType("webcam")}
          className={`
            relative flex flex-col items-center justify-center 
            h-48 rounded-2xl border-2 transition-all duration-200
            ${sourceType === "webcam"
              ? "border-blue-500 shadow-lg"
              : "border-gray-300 hover:border-gray-400"
            }
          `}
        >
          {/* Icon tròn */}
          <div className={`
            w-20 h-20 rounded-full flex items-center justify-center mb-4
            ${sourceType === "webcam" ? "bg-blue-500" : "bg-gray-200"}
          `}>
            <Camera className="w-10 h-10 text-white" />
          </div>
          <span className="text-gray-700 font-medium">Webcam</span>
        </button>

        {/* Phần mềm phát trực tiếp (OBS) */}
        <button
          onClick={handleObsSelect}
          className={`
            relative flex flex-col items-center justify-center 
            h-48 rounded-2xl border-2 transition-all duration-200
            ${sourceType === "obs"
              ? "border-blue-500 shadow-lg"
              : "border-gray-300 hover:border-gray-400"
            }
          `}
        >
          {/* Icon tròn */}
          <div className={`
            w-20 h-20 rounded-full flex items-center justify-center mb-4
            ${sourceType === "obs" ? "bg-blue-500" : "bg-gray-200"}
          `}>
            <Key className="w-10 h-10 text-white" />
          </div>
          <span className="text-gray-700 font-medium text-center px-4 leading-tight">
            Phần mềm phát trực tiếp
          </span>
        </button>
      </div>
    </div>
  );
}