import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, ProtectedRoute } from "@/lib/auth";
import Landing from "@/pages/Landing";
import JoinRoom from "@/pages/JoinRoom";
import Play from "@/pages/Play";
import TrainerLogin from "@/pages/TrainerLogin";
import TrainerDashboard from "@/pages/TrainerDashboard";
import GameSetup from "@/pages/GameSetup";
import TrainerConsole from "@/pages/TrainerConsole";
import TrainerReports from "@/pages/TrainerReports";
import DemoPlay from "@/pages/DemoPlay";
import { GamesPage, JoinCodePage } from "@/pages/SitePages";

export default function App() {
  return (
    <div className="App emp-bg">
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Landing />} />
            <Route path="/games" element={<GamesPage />} />
            <Route path="/join" element={<JoinCodePage />} />
            <Route path="/play" element={<DemoPlay />} />
            <Route path="/join/:code" element={<JoinRoom />} />
            <Route path="/play/:code" element={<Play />} />
            <Route path="/trainer/login" element={<TrainerLogin />} />
            <Route path="/trainer" element={<ProtectedRoute><TrainerDashboard /></ProtectedRoute>} />
            <Route path="/trainer/setup/:gameId" element={<ProtectedRoute><GameSetup /></ProtectedRoute>} />
            <Route path="/trainer/reports" element={<ProtectedRoute><TrainerReports /></ProtectedRoute>} />
            <Route path="/trainer/room/:code" element={<ProtectedRoute><TrainerConsole /></ProtectedRoute>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      <Toaster theme="dark" position="top-center" richColors />
    </div>
  );
}
