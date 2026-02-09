import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { ArrowLeft, Search, Users, Phone, Mail, Tag, AlertTriangle, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import type { Tables } from "@/integrations/supabase/types";

const CustomerManagement = () => {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [customers, setCustomers] = useState<Tables<"customers">[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [editingCustomer, setEditingCustomer] = useState<Tables<"customers"> | null>(null);
  const [editForm, setEditForm] = useState({ notes: "", tags: [] as string[], newTag: "" });

  useEffect(() => {
    if (!user) return;
    const fetchData = async () => {
      let r: Tables<"restaurants"> | null = null;
      if (userRole === "superadmin") {
        const { data } = await supabase.from("restaurants").select("*").limit(1).maybeSingle();
        r = data;
      } else {
        const { data } = await supabase.from("restaurants").select("*").eq("owner_user_id", user.id).maybeSingle();
        r = data;
      }
      setRestaurant(r);
      if (r) {
        const { data: c } = await supabase
          .from("customers")
          .select("*")
          .eq("restaurant_id", r.id)
          .order("name");
        setCustomers(c ?? []);
      }
      setLoading(false);
    };
    fetchData();
  }, [user, userRole]);

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.phone?.includes(search) ||
      c.email?.toLowerCase().includes(search.toLowerCase())
  );

  const openEdit = (c: Tables<"customers">) => {
    setEditingCustomer(c);
    setEditForm({ notes: c.notes ?? "", tags: c.tags ?? [], newTag: "" });
  };

  const handleAddTag = () => {
    const tag = editForm.newTag.trim();
    if (tag && !editForm.tags.includes(tag)) {
      setEditForm((f) => ({ ...f, tags: [...f.tags, tag], newTag: "" }));
    }
  };

  const handleRemoveTag = (tag: string) => {
    setEditForm((f) => ({ ...f, tags: f.tags.filter((t) => t !== tag) }));
  };

  const handleSaveCustomer = async () => {
    if (!editingCustomer) return;
    const { error } = await supabase
      .from("customers")
      .update({ notes: editForm.notes || null, tags: editForm.tags })
      .eq("id", editingCustomer.id);
    if (error) {
      toast.error("Erro ao salvar cliente");
    } else {
      toast.success("Cliente atualizado");
      setCustomers((prev) =>
        prev.map((c) =>
          c.id === editingCustomer.id ? { ...c, notes: editForm.notes || null, tags: editForm.tags } : c
        )
      );
      setEditingCustomer(null);
    }
  };

  if (loading) {
    return (
      <div className="container py-12">
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!restaurant) {
    return (
      <div className="container py-20 text-center text-muted-foreground">
        Nenhum restaurante encontrado.
      </div>
    );
  }

  return (
    <div className="container py-12">
      <div className="mb-8 flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/admin")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div>
          <h1 className="font-serif text-3xl font-bold">Clientes</h1>
          <p className="text-muted-foreground">{customers.length} clientes cadastrados</p>
        </div>
      </div>

      <div className="relative mb-6 max-w-md">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar por nome, telefone ou email..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-10"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          {customers.length === 0
            ? "Nenhum cliente registrado. Clientes são criados automaticamente a partir de reservas."
            : "Nenhum cliente encontrado."}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((c) => (
            <Card key={c.id} className="cursor-pointer transition-shadow hover:shadow-md" onClick={() => openEdit(c)}>
              <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">{c.name}</span>
                    {c.total_no_shows > 0 && (
                      <Badge variant="destructive" className="gap-1">
                        <AlertTriangle className="h-3 w-3" /> {c.total_no_shows} no-show{c.total_no_shows > 1 ? "s" : ""}
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                    {c.phone && (
                      <span className="flex items-center gap-1"><Phone className="h-3.5 w-3.5" />{c.phone}</span>
                    )}
                    {c.email && (
                      <span className="flex items-center gap-1"><Mail className="h-3.5 w-3.5" />{c.email}</span>
                    )}
                    <span className="flex items-center gap-1">
                      <Users className="h-3.5 w-3.5" />{c.total_reservations} reserva{c.total_reservations !== 1 ? "s" : ""}
                    </span>
                  </div>
                  {c.tags && c.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {c.tags.map((tag) => (
                        <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                      ))}
                    </div>
                  )}
                </div>
                {c.notes && (
                  <p className="max-w-xs text-xs text-muted-foreground italic truncate">{c.notes}</p>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Edit Dialog */}
      <Dialog open={!!editingCustomer} onOpenChange={(open) => !open && setEditingCustomer(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingCustomer?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
              {editingCustomer?.phone && (
                <span className="flex items-center gap-1"><Phone className="h-4 w-4" />{editingCustomer.phone}</span>
              )}
              {editingCustomer?.email && (
                <span className="flex items-center gap-1"><Mail className="h-4 w-4" />{editingCustomer.email}</span>
              )}
              <span className="flex items-center gap-1">
                <Users className="h-4 w-4" />{editingCustomer?.total_reservations} reservas
              </span>
              {(editingCustomer?.total_no_shows ?? 0) > 0 && (
                <span className="flex items-center gap-1 text-destructive">
                  <AlertTriangle className="h-4 w-4" />{editingCustomer?.total_no_shows} no-shows
                </span>
              )}
            </div>

            <div className="space-y-2">
              <Label>Observações internas</Label>
              <Textarea
                value={editForm.notes}
                onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                placeholder="Notas sobre o cliente..."
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Tags</Label>
              <div className="flex flex-wrap gap-1">
                {editForm.tags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="gap-1">
                    {tag}
                    <button onClick={() => handleRemoveTag(tag)}>
                      <X className="h-3 w-3" />
                    </button>
                  </Badge>
                ))}
              </div>
              <div className="flex gap-2">
                <Input
                  value={editForm.newTag}
                  onChange={(e) => setEditForm((f) => ({ ...f, newTag: e.target.value }))}
                  placeholder="Nova tag..."
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddTag())}
                  className="flex-1"
                />
                <Button size="sm" variant="outline" onClick={handleAddTag} disabled={!editForm.newTag.trim()}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <Button onClick={handleSaveCustomer} className="w-full">Salvar</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default CustomerManagement;
