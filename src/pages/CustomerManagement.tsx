import { useEffect, useState, useMemo } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  ArrowLeft,
  Search,
  Users,
  Phone,
  Mail,
  AlertTriangle,
  Plus,
  X,
  Calendar,
  Clock,
  TrendingDown,
  CalendarDays,
  MapPin,
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { format, differenceInDays } from "date-fns";
import { parseLocalDate } from "@/lib/utils";
import { ptBR } from "date-fns/locale";
import type { Tables } from "@/integrations/supabase/types";
import CustomerCommunicationLogs from "@/components/CustomerCommunicationLogs";

type CustomerRow = Tables<"customers">;
type ReservationRow = Tables<"reservations">;
type EnvironmentRow = Tables<"environments">;

// Calculated metrics helper
const calcMetrics = (c: CustomerRow) => {
  const noShowRate =
    c.total_reservations > 0
      ? Math.round((c.total_no_shows / c.total_reservations) * 100)
      : 0;
  const daysSinceLastVisit = c.last_visit
    ? differenceInDays(new Date(), new Date(c.last_visit))
    : null;
  return { noShowRate, daysSinceLastVisit };
};

const STATUS_LABELS: Record<string, string> = {
  pending: "Pendente",
  confirmed: "Confirmada",
  cancelled: "Cancelada",
  no_show: "No-show",
  checked_in: "Check-in",
};

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "outline",
  confirmed: "secondary",
  cancelled: "destructive",
  no_show: "destructive",
  checked_in: "default",
};

type SortOption = "name" | "visits_desc" | "noshow_desc" | "last_visit_desc";
type TagFilter = string | "__all__";

const CustomerManagement = () => {
  const { user, userRole } = useAuth();
  const navigate = useNavigate();
  const [restaurant, setRestaurant] = useState<Tables<"restaurants"> | null>(null);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("name");
  const [tagFilter, setTagFilter] = useState<TagFilter>("__all__");

  // Edit dialog state
  const [editingCustomer, setEditingCustomer] = useState<CustomerRow | null>(null);
  const [editForm, setEditForm] = useState({ notes: "", tags: [] as string[], newTag: "" });

  // Reservation history
  const [customerReservations, setCustomerReservations] = useState<ReservationRow[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  // Environments lookup
  const [environments, setEnvironments] = useState<EnvironmentRow[]>([]);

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
        const [{ data: c }, { data: envs }] = await Promise.all([
          supabase.from("customers").select("*").eq("restaurant_id", r.id).order("name"),
          supabase.from("environments").select("*").eq("restaurant_id", r.id),
        ]);
        setCustomers(c ?? []);
        setEnvironments(envs ?? []);
      }
      setLoading(false);
    };
    fetchData();
  }, [user, userRole]);

  const envName = (id: string | null | undefined) =>
    id ? environments.find((e) => e.id === id)?.name : null;

  // All unique tags across customers
  const allTags = useMemo(() => {
    const set = new Set<string>();
    customers.forEach((c) => c.tags?.forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [customers]);

  // Filter + sort
  const processed = useMemo(() => {
    let list = customers.filter(
      (c) =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.phone?.includes(search) ||
        c.email?.toLowerCase().includes(search.toLowerCase())
    );

    if (tagFilter !== "__all__") {
      list = list.filter((c) => c.tags?.includes(tagFilter));
    }

    const sorted = [...list];
    switch (sortBy) {
      case "visits_desc":
        sorted.sort((a, b) => b.total_reservations - a.total_reservations);
        break;
      case "noshow_desc":
        sorted.sort((a, b) => {
          const rateA = a.total_reservations > 0 ? a.total_no_shows / a.total_reservations : 0;
          const rateB = b.total_reservations > 0 ? b.total_no_shows / b.total_reservations : 0;
          return rateB - rateA;
        });
        break;
      case "last_visit_desc":
        sorted.sort((a, b) => {
          if (!a.last_visit) return 1;
          if (!b.last_visit) return -1;
          return new Date(b.last_visit).getTime() - new Date(a.last_visit).getTime();
        });
        break;
      default:
        sorted.sort((a, b) => a.name.localeCompare(b.name));
    }
    return sorted;
  }, [customers, search, tagFilter, sortBy]);

  // Open edit dialog + fetch reservation history
  const openEdit = async (c: CustomerRow) => {
    setEditingCustomer(c);
    setEditForm({ notes: c.notes ?? "", tags: c.tags ?? [], newTag: "" });
    setLoadingHistory(true);
    setCustomerReservations([]);

    // Fetch history by phone match
    if (c.phone && restaurant) {
      const { data } = await supabase
        .from("reservations")
        .select("*")
        .eq("restaurant_id", restaurant.id)
        .ilike("guest_phone", `%${c.phone.replace(/\D/g, "").slice(-8)}%`)
        .order("date", { ascending: false })
        .limit(20);
      setCustomerReservations(data ?? []);
    }
    setLoadingHistory(false);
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

      {/* Search + Filters */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, telefone ou email..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10"
          />
        </div>
        <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
          <SelectTrigger className="w-[180px]">
            <SelectValue placeholder="Ordenar por" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name">Nome (A-Z)</SelectItem>
            <SelectItem value="visits_desc">Mais visitas</SelectItem>
            <SelectItem value="noshow_desc">Maior no-show %</SelectItem>
            <SelectItem value="last_visit_desc">Última visita</SelectItem>
          </SelectContent>
        </Select>
        {allTags.length > 0 && (
          <Select value={tagFilter} onValueChange={(v) => setTagFilter(v as TagFilter)}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Filtrar tag" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="__all__">Todas as tags</SelectItem>
              {allTags.map((tag) => (
                <SelectItem key={tag} value={tag}>{tag}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      {processed.length === 0 ? (
        <div className="py-12 text-center text-muted-foreground">
          {customers.length === 0
            ? "Nenhum cliente registrado. Clientes são criados automaticamente a partir de reservas."
            : "Nenhum cliente encontrado."}
        </div>
      ) : (
        <div className="space-y-3">
          {processed.map((c) => {
            const { noShowRate, daysSinceLastVisit } = calcMetrics(c);
            return (
              <Card key={c.id} className="cursor-pointer transition-shadow hover:shadow-md" onClick={() => openEdit(c)}>
                <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold">{c.name}</span>
                      {c.total_no_shows > 0 && (
                        <Badge variant="destructive" className="gap-1 text-xs">
                          <AlertTriangle className="h-3 w-3" /> {c.total_no_shows} no-show{c.total_no_shows > 1 ? "s" : ""}
                        </Badge>
                      )}
                      {noShowRate > 0 && (
                        <Badge variant="outline" className="gap-1 text-xs text-destructive border-destructive/30">
                          <TrendingDown className="h-3 w-3" /> {noShowRate}%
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
                      {daysSinceLastVisit !== null && (
                        <span className="flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {daysSinceLastVisit === 0
                            ? "Hoje"
                            : `${daysSinceLastVisit}d atrás`}
                        </span>
                      )}
                      {envName(c.preferred_environment_id) && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" />{envName(c.preferred_environment_id)}
                        </span>
                      )}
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
            );
          })}
        </div>
      )}

      {/* Edit / Detail Dialog */}
      <Dialog open={!!editingCustomer} onOpenChange={(open) => !open && setEditingCustomer(null)}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-serif">{editingCustomer?.name}</DialogTitle>
          </DialogHeader>
          {editingCustomer && (
            <div className="space-y-5">
              {/* Metrics summary */}
              {(() => {
                const { noShowRate, daysSinceLastVisit } = calcMetrics(editingCustomer);
                return (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <MetricCard label="Reservas" value={String(editingCustomer.total_reservations)} />
                    <MetricCard label="No-shows" value={String(editingCustomer.total_no_shows)} variant={editingCustomer.total_no_shows > 0 ? "destructive" : "default"} />
                    <MetricCard label="Taxa no-show" value={`${noShowRate}%`} variant={noShowRate > 30 ? "destructive" : "default"} />
                    <MetricCard
                      label="Última visita"
                      value={
                        daysSinceLastVisit === null
                          ? "—"
                          : daysSinceLastVisit === 0
                            ? "Hoje"
                            : `${daysSinceLastVisit}d`
                      }
                    />
                  </div>
                );
              })()}

              {/* Contact info + preferred environment */}
              <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                {editingCustomer.phone && (
                  <span className="flex items-center gap-1"><Phone className="h-4 w-4" />{editingCustomer.phone}</span>
                )}
                {editingCustomer.email && (
                  <span className="flex items-center gap-1"><Mail className="h-4 w-4" />{editingCustomer.email}</span>
                )}
                {envName(editingCustomer.preferred_environment_id) && (
                  <span className="flex items-center gap-1 text-primary">
                    <MapPin className="h-4 w-4" />Prefere: {envName(editingCustomer.preferred_environment_id)}
                  </span>
                )}
              </div>

              {/* Reservation history */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Histórico de reservas</Label>
                {loadingHistory ? (
                  <div className="h-20 animate-pulse rounded bg-muted" />
                ) : customerReservations.length === 0 ? (
                  <p className="text-xs text-muted-foreground">Nenhuma reserva encontrada.</p>
                ) : (
                  <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-md border p-2">
                    {customerReservations.map((r) => (
                      <div key={r.id} className="flex items-center justify-between gap-2 rounded px-2 py-1.5 text-xs hover:bg-muted/50">
                        <div className="flex items-center gap-2">
                          <Calendar className="h-3 w-3 text-muted-foreground" />
                          <span>{format(parseLocalDate(r.date), "dd/MM/yyyy")}</span>
                          <Clock className="h-3 w-3 text-muted-foreground" />
                          <span>{r.time_slot}</span>
                          <span className="text-muted-foreground">{r.people_count}p</span>
                        </div>
                        <Badge variant={STATUS_VARIANT[r.status] ?? "outline"} className="text-[10px] px-1.5 py-0">
                          {STATUS_LABELS[r.status] ?? r.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Communication history */}
              {restaurant && (
                <div className="space-y-2">
                  <Label className="text-sm font-medium">Comunicações enviadas</Label>
                  <CustomerCommunicationLogs
                    restaurantId={restaurant.id}
                    customerPhone={editingCustomer.phone}
                    customerEmail={editingCustomer.email}
                  />
                </div>
              )}

              {/* Notes */}
              <div className="space-y-2">
                <Label>Observações internas</Label>
                <Textarea
                  value={editForm.notes}
                  onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Notas sobre o cliente..."
                  rows={3}
                />
              </div>

              {/* Tags */}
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
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

// Small metric card component
const MetricCard = ({
  label,
  value,
  variant = "default",
}: {
  label: string;
  value: string;
  variant?: "default" | "destructive";
}) => (
  <div className={`rounded-lg border p-3 text-center ${variant === "destructive" ? "border-destructive/30 bg-destructive/5" : ""}`}>
    <p className="text-lg font-bold">{value}</p>
    <p className="text-[11px] text-muted-foreground">{label}</p>
  </div>
);

export default CustomerManagement;
