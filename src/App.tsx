import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import Users from "./pages/Users";
import SurveysAdmin from "./pages/SurveysAdmin";
import Surveys from "./pages/Surveys";
import SurveyStandalone from "./pages/SurveyStandalone";
import SurveyAnalysis from "./pages/SurveyAnalysis";
import ReportArchive from "./pages/ReportArchive";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Index />} />
          <Route path="/auth" element={<Auth />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/users" element={<Users />} />
          <Route path="/surveys-admin" element={<SurveysAdmin />} />
          <Route path="/surveys-admin/analysis/:surveyId" element={<SurveyAnalysis />} />
          <Route path="/report-archive" element={<ReportArchive />} />
          <Route path="/surveys" element={<Surveys />} />
          <Route path="/survey/:surveyId" element={<SurveyStandalone />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
