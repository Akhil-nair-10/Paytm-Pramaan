import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./context/AuthContext";
import LandingPage from "./pages/LandingPage";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import DashboardPage from "./pages/DashboardPage";
import DocumentsPage from "./pages/DocumentsPage";
import FinancialInsightsPage from "./pages/FinancialInsightsPage";
import AssistantPage from "./pages/AssistantPage";
import PassportPage from "./pages/PassportPage";
import ProfilePage from "./pages/ProfilePage";
import VerifyPassportPage from "./pages/VerifyPassportPage";
import NotFoundPage from "./pages/NotFoundPage";

const protectedRoutes = [
  { path: "/dashboard", Component: DashboardPage },
  { path: "/documents", Component: DocumentsPage },
  { path: "/insights", Component: FinancialInsightsPage },
  { path: "/assistant", Component: AssistantPage },
  { path: "/passport", Component: PassportPage },
  { path: "/profile", Component: ProfilePage },
];

function PrivateRoute({ children }) {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/verify-passport" element={<VerifyPassportPage />} />
      <Route path="/verify-passport/:token" element={<VerifyPassportPage />} />

      {protectedRoutes.map(({ path, Component }) => (
        <Route
          key={path}
          path={path}
          element={
            <PrivateRoute>
              <Component />
            </PrivateRoute>
          }
        />
      ))}

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
