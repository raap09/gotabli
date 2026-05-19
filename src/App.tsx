import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import MainLayout from "@/components/MainLayout";
import ProtectedRoute from "@/components/ProtectedRoute";
import OnboardingGuard from "@/components/OnboardingGuard";
import OnboardingRoute from "@/components/OnboardingRoute";
import AdminLayout from "@/components/admin/AdminLayout";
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
import WaitlistStatusPublic from "./pages/WaitlistStatusPublic";
import DigitalMenuAdmin from "./pages/DigitalMenuAdmin";
import DigitalMenuPublic from "./pages/DigitalMenuPublic";
import ExperiencesAdmin from "./pages/ExperiencesAdmin";
import GuaranteeAdmin from "./pages/GuaranteeAdmin";
import ExperienceSuccess from "./pages/ExperienceSuccess";
import AbraselLanding from "./pages/AbraselLanding";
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
            {/* Onboarding route — clean, outside MainLayout */}
            <Route path="/admin/onboarding" element={<OnboardingRoute />} />

            {/* Admin shell — sidebar + topbar, outside MainLayout */}
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<OnboardingGuard><AdminDashboard /></OnboardingGuard>} />
              <Route path="/admin/settings" element={<OnboardingGuard><RestaurantSettings /></OnboardingGuard>} />
              <Route path="/admin/customers" element={<OnboardingGuard><CustomerManagement /></OnboardingGuard>} />
              <Route path="/admin/analytics" element={<OnboardingGuard><RestaurantAnalytics /></OnboardingGuard>} />
              <Route path="/admin/subscription" element={<OnboardingGuard><SubscriptionPage /></OnboardingGuard>} />
              <Route path="/admin/waitlist" element={<OnboardingGuard><WaitlistPage /></OnboardingGuard>} />
              <Route path="/admin/menu-digital" element={<OnboardingGuard><DigitalMenuAdmin /></OnboardingGuard>} />
              <Route path="/admin/experiences" element={<OnboardingGuard><ExperiencesAdmin /></OnboardingGuard>} />
              <Route path="/admin/guarantee" element={<OnboardingGuard><GuaranteeAdmin /></OnboardingGuard>} />
            </Route>

            <Route element={<MainLayout />}>
              {/* Public routes */}
              <Route path="/" element={<Index />} />
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/restaurants" element={<Restaurants />} />
              <Route path="/r/experience-success" element={<ExperienceSuccess />} />
              <Route path="/r/:slug" element={<RestaurantPublic />} />
              <Route path="/r/:slug/fila" element={<WaitlistPublic />} />
              <Route path="/r/:slug/fila/status" element={<WaitlistStatusPublic />} />
              <Route path="/menu/:slug" element={<DigitalMenuPublic />} />
              <Route path="/restaurants/:id" element={<RestaurantDetail />} />
              <Route path="/my-reservations" element={<MyReservations />} />

              {/* Register restaurant — protected but no onboarding guard */}
              <Route path="/register-restaurant" element={<ProtectedRoute><RegisterRestaurant /></ProtectedRoute>} />

              {/* Superadmin routes — no onboarding guard */}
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
