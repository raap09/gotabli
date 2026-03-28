import { Navigate } from "react-router-dom";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import { useOnboarding } from "@/hooks/useOnboarding";
import OnboardingChat from "@/components/OnboardingChat";
import ConfigPreviewCard from "@/components/ConfigPreviewCard";

const OnboardingPage = () => {
  const { restaurant, loading: restaurantLoading } = useUserRestaurant();
  const { messages, configDraft, toolsCalled, loading, handleSend } = useOnboarding(
    restaurant?.id ?? null
  );

  if (restaurantLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!restaurant) {
    return <Navigate to="/register-restaurant" replace />;
  }

  return (
    <div className="container mx-auto max-w-6xl px-4 py-6">
      <h1 className="mb-6 text-2xl font-bold text-foreground">Configuração Assistida</h1>
      <div className="grid gap-6 lg:grid-cols-3" style={{ height: "calc(100vh - 200px)" }}>
        <div className="lg:col-span-2 min-h-0">
          <OnboardingChat messages={messages} loading={loading} onSend={handleSend} />
        </div>
        <div>
          <ConfigPreviewCard configDraft={configDraft} toolsCalled={toolsCalled} />
        </div>
      </div>
    </div>
  );
};

export default OnboardingPage;
