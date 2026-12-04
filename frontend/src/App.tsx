import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "./pages/Login";
import Register from "./pages/Register";
import InitialSetup from "./pages/InitialSetup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AcceptInvitation from "./pages/AcceptInvitation";
import AuthProvider from "./auth/AuthProvider";
import ProtectedRoute from "./auth/ProtectedRoute";
import ToastProvider from "./components/ToastProvider";
import AppLayout from "./components/AppLayout";
import NavProvider from "./nav/NavProvider";
import { useAuth } from "./auth/auth-context";

/** Everything behind login: the shared layout + the backend-driven sidebar (re-created per user). */
function AuthenticatedApp() {
  const { user } = useAuth();
  return (
    <NavProvider key={user?.id}>
      <AppLayout />
    </NavProvider>
  );
}

function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/initial-setup" element={<InitialSetup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/accept-invitation" element={<AcceptInvitation />} />
            {/* Every other URL is resolved against the signed-in user's own menu. Restricted
                users (onboarding) are allowed in: the menu then contains only their onboarding page. */}
            <Route
              path="*"
              element={
                <ProtectedRoute allowRestricted>
                  <AuthenticatedApp />
                </ProtectedRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}

export default App;
