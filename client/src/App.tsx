import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AppLayout } from "@/components/layout/AppLayout";
import { ProtectedRoute } from "@/components/layout/ProtectedRoute";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { DashboardPage } from "@/pages/DashboardPage";
import { HistoryPage } from "@/pages/HistoryPage";
import { KanaChartPage } from "@/pages/KanaChartPage";
import { LoginPage } from "@/pages/LoginPage";
import { QuizResultPage } from "@/pages/QuizResultPage";
import { QuizSessionPage } from "@/pages/QuizSessionPage";
import { QuizSetupPage } from "@/pages/QuizSetupPage";
import { RegisterPage } from "@/pages/RegisterPage";

export function App() {
  return (
    <ThemeProvider>
      <TooltipProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<DashboardPage />} />
                  <Route path="/quiz/setup" element={<QuizSetupPage />} />
                  <Route path="/quiz/session" element={<QuizSessionPage />} />
                  <Route path="/results/:id" element={<QuizResultPage />} />
                  <Route path="/history" element={<HistoryPage />} />
                  <Route path="/chart" element={<KanaChartPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </TooltipProvider>
    </ThemeProvider>
  );
}

export default App;
