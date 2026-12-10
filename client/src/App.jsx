import { Route, Routes } from "react-router-dom";
import MainLayout from "./components/layout/MainLayout";
import AdminLayout from "./components/layout/AdminLayout";
import ProtectedRoute, { GuestRoute } from "./components/routing/ProtectedRoute";

import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Skills from "./pages/Skills";
import FindTutor from "./pages/FindTutor";
import FindStudents from "./pages/FindStudents";
import TutorProfile from "./pages/TutorProfile";
import LiveSession from "./pages/LiveSession";
import SessionRoom from "./pages/SessionRoom";
import Sessions from "./pages/Sessions";
import Coins from "./pages/Coins";
import Profile from "./pages/Profile";
import NotFound from "./pages/NotFound";
import AdminOverview from "./pages/admin/AdminOverview";
import AdminUsers from "./pages/admin/AdminUsers";
import AdminSessions from "./pages/admin/AdminSessions";
import AdminActivity from "./pages/admin/AdminActivity";

export default function App() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        {/* open to everyone */}
        <Route index element={<Home />} />
        <Route path="tutors/:id" element={<TutorProfile />} />
        <Route path="login" element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="register" element={<GuestRoute><Register /></GuestRoute>} />

        {/* any logged in user */}
        <Route element={<ProtectedRoute />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="sessions" element={<Sessions />} />
          <Route path="sessions/:id" element={<SessionRoom />} />
          <Route path="coins" element={<Coins />} />
        </Route>

        {/* teachers and learners */}
        <Route element={<ProtectedRoute roles={["teacher", "learner"]} />}>
          <Route path="live" element={<LiveSession />} />
          <Route path="skills" element={<Skills />} />
          <Route path="profile" element={<Profile />} />
        </Route>

        {/* only learners request tutors (teachers invite learners from Find Students) */}
        <Route path="find-tutor" element={<ProtectedRoute roles={["learner"]}><FindTutor /></ProtectedRoute>} />
        {/* privilege based */}
        <Route path="find-students" element={<ProtectedRoute permission="learners:browse"><FindStudents /></ProtectedRoute>} />

        {/* admin panel: nested routes inside AdminLayout */}
        <Route path="admin" element={<ProtectedRoute permission="users:manage"><AdminLayout /></ProtectedRoute>}>
          <Route index element={<AdminOverview />} />
          <Route path="users" element={<AdminUsers />} />
          <Route path="sessions" element={<AdminSessions />} />
          <Route path="activity" element={<AdminActivity />} />
        </Route>

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
