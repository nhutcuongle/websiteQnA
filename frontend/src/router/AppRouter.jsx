import { Routes, Route } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx"; // Thêm từ code 1

// Trang người dùng
import Home from "../pages/Home";
import Login from "../pages/Login";
import Register from "../pages/Register";
import AskQuestion from "../pages/AskQuestion";
import QuestionDetail from "../pages/QuestionDetail";
import ShortVideoFeed from "../components/videos/ShortVideoFeed";
import ProfilePage from "../pages/ProfilePage";
import SearchResult from "../pages/SearchResult";
import LandingPage from "../pages/LandingPage";
import CameraPage from "../pages/CameraPage";
import UploadDetailPage from "../pages/UploadDetailPage";
import LivePage from "../pages/LivePage";
import LiveDetailPage from "../pages/LiveDetailPage";
import MyLivePage from "../pages/MyLivePage";
import LiveEndedPageWrapper from "../pages/LiveEndedPageWrapper";

// Trang quản trị
import ApprovePanel from "../pages/admin/ApprovePanel";
import FilteredWords from "../pages/admin/FilteredWords";
import Statistics from "../pages/admin/Statistics";
import AdminQuestionList from "../pages/admin/AdminQuestionList";
import AdminUserList from "../pages/admin/AdminUserList";
import AdminHashtagManager from "../pages/admin/AdminHashtagManager";
import SettingsPage from "../pages/SettingsPage";
import MessagePage from "../pages/MessagePage";

function AppRouter({ setHideFloatingButtons, setHideSidebar }) {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<Home />} /> {/* giữ giống code 1 */}
      <Route path="/home" element={<Home />} />
      <Route path="/landing" element={<LandingPage />} />{" "}
      {/* giữ landingpage nhưng đưa sang path khác */}
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      {/* User Functionality */}
      <Route path="/ask" element={<AskQuestion />} />
      <Route
        path="/videos"
        element={
          <ShortVideoFeed setHideFloatingButtons={setHideFloatingButtons} />
        }
      />
      <Route path="/:identifier" element={<ProfilePage />} />
      <Route path="/questions/:id" element={<QuestionDetail />} />
      <Route path="/search" element={<SearchResult />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route
        path="/messages"
        element={
          <MessagePage setHideFloatingButtons={setHideFloatingButtons} />
        }
      />
      {/* Live streaming */}
      <Route
        path="/live"
        element={<LivePage setHideFloatingButtons={setHideFloatingButtons} />}
      />
      <Route
        path="/live/:streamId"
        element={
          <LiveDetailPage
            setHideFloatingButtons={setHideFloatingButtons}
            setHideSidebar={setHideSidebar}
          />
        }
      />
      <Route
        path="/mylive/:streamId"
        element={
          <MyLivePage
            setHideFloatingButtons={setHideFloatingButtons}
            setHideSidebar={setHideSidebar}
          />
        }
      />
      <Route
        path="/live-ended/:streamId"
        element={
          <LiveEndedPageWrapper
            setHideFloatingButtons={setHideFloatingButtons}
            setHideSidebar={setHideSidebar}
          />
        }
      />
      {/* Camera & Upload */}
      <Route path="/camera" element={<CameraPage />} />
      <Route path="/upload-detail" element={<UploadDetailPage />} />
      {/* Admin Panel */}
      <Route path="/admin/approve" element={<ApprovePanel />} />
      <Route path="/admin/words" element={<FilteredWords />} />
      <Route path="/admin/stats" element={<Statistics />} />
      <Route path="/admin/questions" element={<AdminQuestionList />} />
      <Route path="/admin/users" element={<AdminUserList />} />
      <Route path="/admin/hashtags" element={<AdminHashtagManager />} />
    </Routes>
  );
}

export default AppRouter;
