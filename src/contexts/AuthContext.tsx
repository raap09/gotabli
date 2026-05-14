import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { User, Session } from "@supabase/supabase-js";
import { setAnalyticsUser, trackEvent } from "@/lib/analytics";
import { supabase } from "@/integrations/supabase/client";

interface AuthContextType {
  user: User | null;
  session: Session | null;
  loading: boolean;
  userRole: string | null;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  userRole: null,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

const fetchUserRole = async (userId: string): Promise<string> => {
  try {
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();
    return data?.role ?? "client";
  } catch (err) {
    console.error("Error fetching user role:", err);
    return "client";
  }
};

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;

    // Listener for ONGOING auth changes (does NOT control loading)
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (!isMounted) return;
        const newUserId = session?.user?.id ?? null;
        let userIdChanged = false;
        setUser((prev) => {
          const prevId = prev?.id ?? null;
          if (prevId === newUserId) return prev;
          userIdChanged = true;
          return session?.user ?? null;
        });
        // Always keep session fresh (token may have rotated) but this won't
        // re-render consumers that only read `user`.
        setSession(session);

        if (session?.user && userIdChanged) {
          setAnalyticsUser(session.user.id);
          if (_event === "SIGNED_IN") {
            trackEvent({ eventType: "login", category: "auth" });
          }
          // Use setTimeout to avoid potential deadlock with Supabase client
          setTimeout(async () => {
            if (!isMounted) return;
            const role = await fetchUserRole(session.user.id);
            if (isMounted) setUserRole(role);
          }, 0);
        } else if (!session?.user && userIdChanged) {
          setAnalyticsUser(null);
          setUserRole(null);
        }
      }
    );

    // INITIAL load (controls loading state)
    const initializeAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();

        if (error) {
          console.error("Session error, clearing auth state:", error);
          // Clear corrupted session data
          await supabase.auth.signOut({ scope: 'local' });
          if (isMounted) {
            setSession(null);
            setUser(null);
            setUserRole(null);
          }
          return;
        }

        if (!isMounted) return;
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          setAnalyticsUser(session.user.id);
          const role = await fetchUserRole(session.user.id);
          if (isMounted) setUserRole(role);
        }
      } catch (err) {
        console.error("Auth initialization error:", err);
        // On any error, clear state and continue — don't block the app
        if (isMounted) {
          setSession(null);
          setUser(null);
          setUserRole(null);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    initializeAuth();

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch (error) {
      console.error("Sign out error:", error);
    } finally {
      // Always clear state, even if signOut fails
      setUser(null);
      setSession(null);
      setUserRole(null);
      // Clear any lingering Supabase keys from localStorage
      try {
        const keysToRemove = Object.keys(localStorage).filter(
          (key) => key.startsWith("sb-") || key.startsWith("supabase")
        );
        keysToRemove.forEach((key) => localStorage.removeItem(key));
      } catch (e) {
        // localStorage might not be available
      }
    }
  };

  return (
    <AuthContext.Provider value={{ user, session, loading, userRole, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};
