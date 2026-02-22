import { useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { AlertTriangle } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";

type Profile = Tables<"profiles">;
type Restaurant = Tables<"restaurants">;

interface Props {
  profile: Profile | null;
  restaurants: Restaurant[];
  currentUserId: string | null;
  onClose: () => void;
  onDeleted: (userId: string) => void;
}

const UserDeletionDialog = ({ profile, restaurants, currentUserId, onClose, onDeleted }: Props) => {
  const [reason, setReason] = useState("");
  const [deleting, setDeleting] = useState(false);

  const userRestaurants = useMemo(() => {
    if (!profile) return [];
    return restaurants.filter((r) => r.owner_user_id === profile.id);
  }, [profile, restaurants]);

  const activeRestaurants = userRestaurants.filter((r) => r.status === "approved");
  const isSelf = profile?.id === currentUserId;
  const canDelete = !isSelf && activeRestaurants.length === 0;

  const handleDelete = async () => {
    if (!profile || !canDelete) return;
    setDeleting(true);

    const { error } = await supabase
      .from("profiles")
      .update({
        deleted_at: new Date().toISOString(),
        deleted_by: currentUserId,
        deletion_reason: reason || "Sem motivo informado",
      } as any)
      .eq("id", profile.id);

    if (error) {
      toast.error("Erro ao excluir usuário: " + error.message);
    } else {
      toast.success(`Usuário ${profile.name} excluído (soft delete)`);
      onDeleted(profile.id);
    }

    setDeleting(false);
    onClose();
  };

  return (
    <AlertDialog open={!!profile} onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive" />
            Excluir usuário
          </AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="space-y-3">
              <p>
                Tem certeza que deseja excluir <strong>{profile?.name}</strong> ({profile?.email})?
              </p>

              {isSelf && (
                <Badge variant="destructive" className="gap-1">
                  Você não pode excluir sua própria conta
                </Badge>
              )}

              {activeRestaurants.length > 0 && (
                <div className="rounded-md bg-destructive/10 p-3 text-sm">
                  <p className="font-medium text-destructive">⚠️ Bloqueio: restaurante ativo</p>
                  <p className="text-muted-foreground mt-1">
                    Este usuário possui {activeRestaurants.length} restaurante(s) ativo(s):
                  </p>
                  <ul className="mt-1 list-disc pl-5 text-muted-foreground">
                    {activeRestaurants.map((r) => (
                      <li key={r.id}>{r.name}</li>
                    ))}
                  </ul>
                  <p className="text-muted-foreground mt-1">
                    Suspenda ou rejeite os restaurantes antes de excluir.
                  </p>
                </div>
              )}

              {canDelete && (
                <>
                  <p className="text-sm text-muted-foreground">
                    Esta ação irá marcar o usuário como excluído (soft delete). Os dados serão mantidos internamente para auditoria.
                  </p>
                  <div>
                    <label className="text-sm font-medium">Motivo da exclusão</label>
                    <Textarea
                      placeholder="Ex: Conta fantasma, teste, duplicada..."
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      className="mt-1"
                      rows={2}
                    />
                  </div>
                </>
              )}
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>Cancelar</AlertDialogCancel>
          {canDelete && (
            <AlertDialogAction
              onClick={handleDelete}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Excluindo..." : "Confirmar exclusão"}
            </AlertDialogAction>
          )}
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default UserDeletionDialog;
