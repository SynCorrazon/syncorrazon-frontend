import React, { useEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import { AuthProvider } from "./contexts/AuthContext";
import { ThemeProvider } from "./contexts/ThemeContext";
import ProtectedRoute from "./components/common/ProtectedRoute";

// Public pages
import LandingPage from "./components/Landing/LandingPage";
import Login from "./components/Auth/Login";
import Signup from "./components/Auth/Signup";
import ForgotPassword from "./components/Auth/ForgotPassword";

// Protected pages
import RoomLobby from "./components/Room/RoomLobby";
import RoomCreation from "./components/Room/RoomCreation";
import VideoPlayer from "./components/VideoPlayer/VideoPlayer";
import SettingsPage from "./components/Settings/SettingsPage";
import AdminAuth from "./components/Admin/AdminAuth";
import AdminPanel from "./components/Admin/AdminPanel";
import AdminSupportReportPage from "./components/Admin/AdminSupportReportPage";
import ApiTester from "./components/ApiTester/ApiTester";
import AgentBridge from "./components/AgentBridge/AgentBridge";
import SupportReport from "./components/common/SupportReport";
import MySupportReports from "./components/common/MySupportReports";
import { useTheme } from "./contexts/ThemeContext";

// 404
import NotFound from "./components/common/NotFound";

const GlobalAppearanceControl = () => {
  const { pathname } = useLocation();
  const { mode, toggleMode } = useTheme();
  const nextMode = mode === "dark" ? "light" : "dark";
  const isAdminPage =
    pathname === "/admin3962" || pathname.startsWith("/admin3962/");
  const hasNavbar =
    pathname === "/lobby" ||
    pathname === "/create-room" ||
    pathname === "/report-issue" ||
    pathname === "/my-reports" ||
    pathname === "/settings" ||
    pathname.startsWith("/room/");

  if (isAdminPage) return null;
  if (hasNavbar || pathname === "/") return null;

  return (
    <button
      type="button"
      className="global-mode-toggle"
      onClick={toggleMode}
      aria-label={`Switch to ${nextMode} mode`}
      title={`Switch to ${nextMode} mode`}
    >
      <span aria-hidden="true">{mode === "dark" ? "☀" : <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" clipRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 1 0 0-20ZM7.5 3.1a8.8 8.8 0 0 1 0 17.8 7 8.9 0 0 0 0-17.8Z" /></svg>}</span>
    </button>
  );
};

const RouteMetadata = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    const isLandingPage = pathname === "/";
    document.title = isLandingPage
      ? "Watch YouTube Together, Wherever You Are | SynCorrazon"
      : "SynCorrazon – Watch Together";

    const robotsTag = document.querySelector('meta[name="robots"]');
    if (robotsTag) {
      robotsTag.setAttribute(
        "content",
        isLandingPage
          ? "index, follow, max-image-preview:large"
          : "noindex, nofollow"
      );
    }
  }, [pathname]);

  return null;
};

function App() {
  return (
    <Router>
      <ThemeProvider>
        <AuthProvider>
          <RouteMetadata />
          <GlobalAppearanceControl />
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />

            <Route
              path="/report-issue"
              element={<ProtectedRoute><SupportReport /></ProtectedRoute>}
            />
            <Route
              path="/my-reports"
              element={<ProtectedRoute><MySupportReports /></ProtectedRoute>}
            />
            <Route
              path="/settings"
              element={<ProtectedRoute><SettingsPage /></ProtectedRoute>}
            />
            <Route
              path="/lobby"
              element={<ProtectedRoute><RoomLobby /></ProtectedRoute>}
            />
            <Route
              path="/create-room"
              element={<ProtectedRoute><RoomCreation /></ProtectedRoute>}
            />
            <Route
              path="/room/:roomId"
              element={<ProtectedRoute><VideoPlayer /></ProtectedRoute>}
            />
            <Route
              path="/agent-bridge"
              element={<ProtectedRoute><AgentBridge /></ProtectedRoute>}
            />
            <Route
              path="/admin3962/api-test"
              element={<AdminAuth><ApiTester adminMode /></AdminAuth>}
            />
            <Route
              path="/admin3962/support-reports/:reference"
              element={<AdminAuth><AdminSupportReportPage /></AdminAuth>}
            />
            <Route
              path="/admin3962"
              element={<AdminAuth><AdminPanel /></AdminAuth>}
            />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;
