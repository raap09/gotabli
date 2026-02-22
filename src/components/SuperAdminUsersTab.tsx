import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { ShieldAlert, Activity, UserX, UserCheck, Utensils, Trash2 } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import UserDeletionDialog from "@/components/superadmin/UserDeletionDialog";

type Profile = Tables<"profiles">;
type Restaurant = Tables<"restaurants">;
type UserRole = Tables<"user_roles">;

const roleLabels: Record<string, string> = {
  client: "Cliente",
  admin: "Administrador",
  superadmin: "Super Admin",
};

const roleBadgeVariant: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  client: "secondary",
  admin: "default",
  superadmin: "destructive",
};

interface Props {
  profiles: Profile[];
  currentUserId: string | null;
  restaurants: Restaurant[];
  onViewUserTimeline?: (profile: Profile) => void;
}

const SuperAdminUsersTab = ({ profiles, currentUserId, restaurants, onViewUserTimeline }: Props) => {
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [pendingChange, setPendingChange] = useState<{ userId: string; newRole: string; userName: string } | null>(null);
  const [updating, setUpdating] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [deletingProfile, setDeletingProfile] = useState<Profile | null>(null);
  const [deletedIds, setDeletedIds] = useState<Set<string>>(new Set());

  // Filter out soft-deleted users
  const activeProfiles = useMemo(() => {
    return profiles.filter((p) => !(p as any).deleted_at && !deletedIds.has(p.id));
  }, [profiles, deletedIds]);

  // Map user -> restaurants
  const userRestaurantMap = useMemo(() => {
    const map: Record<string, Restaurant[]> = {};
    restaurants.forEach(r => {
      if (!map[r.owner_user_id]) map[r.owner_user_id] = [];
      map[r.owner_user_id].push(r);
    });
    return map;
  }, [restaurants]);

  function getUserStatus(userId: string): "no_restaurant" | "onboarding" | "active" {
    const userRests = userRestaurantMap[userId] ?? [];
    if (userRests.length === 0) return "no_restaurant";
    if (userRests.some(r => r.status === "approved")) return "active";
    return "onboarding";
  }

  useEffect(() => {
    const fetchRoles = async () => {
      const { data } = await supabase.from("user_roles").select("user_id, role");
      if (data) {
        const map: Record<string, string> = {};
        data.forEach((r) => (map[r.user_id] = r.role));
        setRoles(map);
      }
      setLoadingRoles(false);
    };
    fetchRoles();
  }, []);

  const handleRoleChange = (userId: string, newRole: string, userName: string) => {
    if (userId === currentUserId && newRole !== "superadmin") {
      toast.error("Você não pode remover seu próprio acesso de Super Admin.");
      return;
    }
    setPendingChange({ userId, newRole, userName });
  };

  const confirmRoleChange = async () => {
    if (!pendingChange) return;
    setUpdating(true);

    const { error } = await supabase
      .from("user_roles")
      .update({ role: pendingChange.newRole as any })
      .eq("user_id", pendingChange.userId);

    if (error) {
      toast.error("Erro ao atualizar role: " + error.message);
    } else {
      toast.success(`Role de ${pendingChange.userName} alterado para ${roleLabels[pendingChange.newRole]}`);
      setRoles((prev) => ({ ...prev, [pendingChange.userId]: pendingChange.newRole }));
    }

    setUpdating(false);
    setPendingChange(null);
  };

  const filteredProfiles = useMemo(() => {
    if (statusFilter === "all") return activeProfiles;
    return activeProfiles.filter(p => getUserStatus(p.id) === statusFilter);
  }, [activeProfiles, statusFilter, userRestaurantMap]);

  const statusCounts = useMemo(() => {
    let noRestaurant = 0, onboarding = 0, active = 0;
    activeProfiles.forEach(p => {
      const s = getUserStatus(p.id);
      if (s === "no_restaurant") noRestaurant++;
      else if (s === "onboarding") onboarding++;
      else active++;
    });
    return { noRestaurant, onboarding, active };
  }, [activeProfiles, userRestaurantMap]);

  const statusBadgeEl = (userId: string) => {
    const status = getUserStatus(userId);
    if (status === "no_restaurant") return (
      <Badge variant="destructive" className="gap-1 text-[10px]">
        <UserX className="h-3 w-3" /> Sem restaurante
      </Badge>
    );
    if (status === "onboarding") return (
      <Badge className="gap-1 text-[10px] bg-amber-500 text-white">
        <Utensils className="h-3 w-3" /> Em onboarding
      </Badge>
    );
    return (
      <Badge variant="default" className="gap-1 text-[10px]">
        <UserCheck className="h-3 w-3" /> Ativo
      </Badge>
    );
  };

  return (
    <>
      {/* Status filter bar */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Button size="sm" variant={statusFilter === "all" ? "default" : "outline"} onClick={() => setStatusFilter("all")} className="text-xs h-8">
          Todos ({activeProfiles.length})
        </Button>
        <Button size="sm" variant={statusFilter === "no_restaurant" ? "default" : "outline"} onClick={() => setStatusFilter("no_restaurant")} className="text-xs h-8 gap-1">
          <UserX className="h-3 w-3" /> Sem restaurante ({statusCounts.noRestaurant})
        </Button>
        <Button size="sm" variant={statusFilter === "onboarding" ? "default" : "outline"} onClick={() => setStatusFilter("onboarding")} className="text-xs h-8 gap-1">
          <Utensils className="h-3 w-3" /> Em onboarding ({statusCounts.onboarding})
        </Button>
        <Button size="sm" variant={statusFilter === "active" ? "default" : "outline"} onClick={() => setStatusFilter("active")} className="text-xs h-8 gap-1">
          <UserCheck className="h-3 w-3" /> Ativos ({statusCounts.active})
        </Button>
      </div>

      <div className="space-y-3">
        {filteredProfiles.map((p) => {
          const role = roles[p.id] ?? "client";
          return (
            <Card key={p.id}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <p className="font-semibold">{p.name}</p>
                    {statusBadgeEl(p.id)}
                  </div>
                  <p className="text-sm text-muted-foreground">{p.email}</p>
                </div>
                <div className="flex items-center gap-3">
                  {loadingRoles ? (
                    <div className="h-8 w-28 animate-pulse rounded bg-muted" />
                  ) : (
                    <>
                      <Badge variant={roleBadgeVariant[role] ?? "secondary"}>
                        {p.id === currentUserId && <ShieldAlert className="mr-1 h-3 w-3" />}
                        {roleLabels[role] ?? role}
                      </Badge>
                      <Select
                        value={role}
                        onValueChange={(val) => handleRoleChange(p.id, val, p.name)}
                      >
                        <SelectTrigger className="w-[160px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="client">Cliente</SelectItem>
                          <SelectItem value="admin">Administrador</SelectItem>
                          <SelectItem value="superadmin">Super Admin</SelectItem>
                        </SelectContent>
                      </Select>
                    </>
                  )}
                  {onViewUserTimeline && (
                    <Button size="sm" variant="ghost" className="gap-1 text-xs" onClick={() => onViewUserTimeline(p)}>
                      <Activity className="h-3 w-3" /> Atividade
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="gap-1 text-xs text-destructive hover:text-destructive"
                    onClick={() => setDeletingProfile(p)}
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                  <p className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(p.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {filteredProfiles.length === 0 && (
          <p className="py-12 text-center text-muted-foreground">Nenhum usuário encontrado.</p>
        )}
      </div>

      <AlertDialog open={!!pendingChange} onOpenChange={(open) => !open && setPendingChange(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar alteração de role</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja alterar o role de <strong>{pendingChange?.userName}</strong> para{" "}
              <strong>{roleLabels[pendingChange?.newRole ?? ""]}</strong>? Essa ação terá efeito imediato.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={updating}>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmRoleChange} disabled={updating}>
              {updating ? "Salvando..." : "Confirmar"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <UserDeletionDialog
        profile={deletingProfile}
        restaurants={restaurants}
        currentUserId={currentUserId}
        onClose={() => setDeletingProfile(null)}
        onDeleted={(userId) => setDeletedIds((prev) => new Set([...prev, userId]))}
      />
    </>
  );
};

export default SuperAdminUsersTab;
