import { useState, useEffect } from "react";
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
import { ShieldAlert } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Profile = Tables<"profiles">;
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
}

const SuperAdminUsersTab = ({ profiles, currentUserId }: Props) => {
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [loadingRoles, setLoadingRoles] = useState(true);
  const [pendingChange, setPendingChange] = useState<{ userId: string; newRole: string; userName: string } | null>(null);
  const [updating, setUpdating] = useState(false);

  // Fetch roles on mount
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

  return (
    <>
      <div className="space-y-3">
        {profiles.map((p) => {
          const role = roles[p.id] ?? "client";
          return (
            <Card key={p.id}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1">
                  <p className="font-semibold">{p.name}</p>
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
                  <p className="text-xs text-muted-foreground whitespace-nowrap">
                    {new Date(p.created_at).toLocaleDateString("pt-BR")}
                  </p>
                </div>
              </CardContent>
            </Card>
          );
        })}
        {profiles.length === 0 && (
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
    </>
  );
};

export default SuperAdminUsersTab;
