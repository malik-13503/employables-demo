import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Home from "@/pages/Home";
import Join from "@/pages/Join";
import Play from "@/pages/Play";
import HostSetup from "@/pages/HostSetup";
import Host from "@/pages/Host";
import Practice from "@/pages/Practice";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/join" element={<Join />} />
        <Route path="/join/:code" element={<Join />} />
        <Route path="/play/:code" element={<Play />} />
        <Route path="/host" element={<HostSetup />} />
        <Route path="/host/:code" element={<Host />} />
        <Route path="/practice" element={<Practice />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
