import { Navigate } from "react-router-dom";
import { useOnboardingGuard } from "@/hooks/useOnboardingGuard";
import { Clock } from "lucide-react";

interface OnboardingGuardProps {
  children: React.ReactNode;
}

const PendingApprovalScreen = () => (
  <div className="flex min-h-screen items-center justify-center bg-background px-4">
    <div className="max-w-md text-center space-y-4">
      <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-muted">
        <Clock className="h-8 w-8 text-muted-foreground" />
      </div>
      <h1 className="text-2xl font-bold text-foreground">Conta em análise</h1>
      <p className="text-muted-foreground">
        Sua conta está em análise. Em breve você receberá a confirmação por email.
      </p>
    </div>
  </div>
);

const OnboardingGuard = ({ children }: OnboardingGuardProps) => {
  const { isLoading, isApproved, isOnboarded, user } = useOnboardingGuard();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!isApproved) {
    return <PendingApprovalScreen />;
  }

  if (!isOnboarded) {
    return <Navigate to="/admin/onboarding" replace />;
  }

  return <>{children}</>;
};

export default OnboardingGuard;
