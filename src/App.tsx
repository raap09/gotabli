import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import MainLayout from "@/components/MainLayout";
import ProtectedRoute from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Restaurants from "./pages/Restaurants";
import RestaurantDetail from "./pages/RestaurantDetail";
import RestaurantPublic from "./pages/RestaurantPublic";
import MyReservations from "./pages/MyReservations";
import AdminDashboard from "./pages/AdminDashboard";
import RestaurantSettings from "./pages/RestaurantSettings";
import RegisterRestaurant from "./pages/RegisterRestaurant";
import SuperAdminDashboard from "./pages/SuperAdminDashboard";
import CustomerManagement from "./pages/CustomerManagement";
import RestaurantAnalytics from "./pages/RestaurantAnalytics";
import SuperAdminCommunications from "./pages/SuperAdminCommunications";
import SubscriptionPage from "./pages/SubscriptionPage";
import WaitlistPage from "./pages/WaitlistPage";
import WaitlistPublic from "./pages/WaitlistPublic";
import DigitalMenuAdmin from "./pages/DigitalMenuAdmin";
import DigitalMenuPublic from "./pages/DigitalMenuPublic";
import ExperiencesAdmin from "./pages/ExperiencesAdmin";
import ExperienceSuccess from "./pages/ExperienceSuccess";
import AbraselLanding from "./pages/AbraselLanding";
import OnboardingPage from "./pages/OnboardingPage";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route element={<MainLayout />}>
              <Route path="/" element={<Index />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/restaurants" element={<Restaurants />} />
              <Route path="/r/experience-success" element={<ExperienceSuccess />} />
              <Route path="/r/:slug" element={<RestaurantPublic />} />
              <Route path="/r/:slug/fila" element={<WaitlistPublic />} />
              <Route path="/menu/:slug" element={<DigitalMenuPublic />} />
              <Route path="/restaurants/:id" element={<RestaurantDetail />} />
              <Route path="/my-reservations" element={<MyReservations />} />
              <Route path="/admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
              <Route path="/admin/settings" element={<ProtectedRoute><RestaurantSettings /></ProtectedRoute>} />
              <Route path="/admin/customers" element={<ProtectedRoute><CustomerManagement /></ProtectedRoute>} />
              <Route path="/admin/analytics" element={<ProtectedRoute><RestaurantAnalytics /></ProtectedRoute>} />
              <Route path="/admin/subscription" element={<ProtectedRoute><SubscriptionPage /></ProtectedRoute>} />
              <Route path="/admin/waitlist" element={<ProtectedRoute><WaitlistPage /></ProtectedRoute>} />
              <Route path="/admin/menu-digital" element={<ProtectedRoute><DigitalMenuAdmin /></ProtectedRoute>} />
              <Route path="/admin/experiences" element={<ProtectedRoute><ExperiencesAdmin /></ProtectedRoute>} />
              <Route path="/admin/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
              <Route path="/register-restaurant" element={<ProtectedRoute><RegisterRestaurant /></ProtectedRoute>} />
              <Route path="/superadmin" element={<ProtectedRoute requiredRole="superadmin"><SuperAdminDashboard /></ProtectedRoute>} />
              <Route path="/superadmin/communications" element={<ProtectedRoute requiredRole="superadmin"><SuperAdminCommunications /></ProtectedRoute>} />
            </Route>
            <Route path="/abrasel" element={<AbraselLanding />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
  </QueryClientProvider>
);

export default App;
