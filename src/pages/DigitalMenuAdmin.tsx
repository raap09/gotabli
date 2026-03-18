import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Copy, ExternalLink, FileText, Plus, Save, Trash2, Upload, Sparkles } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

type MenuRow = Tables<"digital_menus">;
type CategoryRow = Tables<"digital_menu_categories">;
type ItemRow = Tables<"digital_menu_items">;
type AnalyticsRow = Pick<Tables<"digital_menu_analytics">, "event_type" | "item_id">;
type MenuInsert = TablesInsert<"digital_menus">;
type CategoryInsert = TablesInsert<"digital_menu_categories">;
type ItemInsert = TablesInsert<"digital_menu_items">;
type CategoryUpdate = TablesUpdate<"digital_menu_categories">;
type ItemUpdate = TablesUpdate<"digital_menu_items">;
type CategoryWithItems = CategoryRow & { items: ItemRow[] };
type AddonRow = Tables<"restaurant_addons"> & {
  addon_definitions: Pick<Tables<"addon_definitions">, "slug"> | null;
};

type MenuFormState = {
  title: string;
  subtitle: string;
  description: string;
  slug: string;
  cover_image_url: string;
  pdf_url: string;
  is_active: boolean;
  show_prices: boolean;
  enable_preorder: boolean;
};

const buildInitialForm = (restaurant: Tables<"restaurants">): MenuFormState => ({
  title: restaurant.name,
  subtitle: "Cardápio digital",
  description: restaurant.description ?? "",
  slug: `${restaurant.slug ?? "menu"}-menu`,
  cover_image_url: restaurant.images?.[0] ?? "",
  pdf_url: "",
  is_active: false,
  show_prices: true,
  enable_preorder: false,
});

const sanitizeSlug = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

const parsePrice = (value: string) => {
  if (!value.trim()) return null;
  const normalized = value.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : null;
};

const PriceInput = ({ priceCents, onCommit, placeholder }: { priceCents: number | null; onCommit: (v: number | null) => void; placeholder?: string }) => {
  const [local, setLocal] = React.useState(() => priceCents ? (priceCents / 100).toFixed(2).replace(".", ",") : "");
  React.useEffect(() => {
    setLocal(priceCents ? (priceCents / 100).toFixed(2).replace(".", ",") : "");
  }, [priceCents]);
  return (
    <Input
      value={local}
      onChange={(e) => setLocal(e.target.value)}
      onBlur={() => onCommit(parsePrice(local))}
      placeholder={placeholder ?? "Preço"}
    />
  );
};

const DigitalMenuAdmin = () => {
  const navigate = useNavigate();
  const { restaurant, loading: restaurantLoading } = useUserRestaurant();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [uploadingImage, setUploadingImage] = useState<string | null>(null);
  const [addonActive, setAddonActive] = useState(false);
  const [menu, setMenu] = useState<MenuRow | null>(null);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsRow[]>([]);
  const [form, setForm] = useState<MenuFormState>({
    title: "",
    subtitle: "",
    description: "",
    slug: "",
    cover_image_url: "",
    pdf_url: "",
    is_active: false,
    show_prices: true,
    enable_preorder: false,
  });

  useEffect(() => {
    if (!restaurant?.id) return;

    const fetchData = async () => {
      setLoading(true);

      const [menuResponse, addonsResponse] = await Promise.all([
        supabase.from("digital_menus").select("*").eq("restaurant_id", restaurant.id).maybeSingle(),
        supabase
          .from("restaurant_addons")
          .select("status, addon_definitions(slug)")
          .eq("restaurant_id", restaurant.id),
      ]);

      const menuData = menuResponse.data;
      const addonRows = ((addonsResponse.data ?? []) as unknown as AddonRow[]).filter(Boolean);
      setAddonActive(
        addonRows.some((row) => row.status !== "cancelled" && row.addon_definitions?.slug === "digital-menu"),
      );

      if (!menuData) {
        setMenu(null);
        setCategories([]);
        setItems([]);
        setAnalytics([]);
        setForm(buildInitialForm(restaurant));
        setLoading(false);
        return;
      }

      const [categoriesResponse, itemsResponse, analyticsResponse] = await Promise.all([
        supabase.from("digital_menu_categories").select("*").eq("menu_id", menuData.id).order("sort_order"),
        supabase.from("digital_menu_items").select("*").order("sort_order"),
        supabase.from("digital_menu_analytics").select("event_type, item_id").eq("menu_id", menuData.id),
      ]);

      const categoriesData = categoriesResponse.data ?? [];
      const itemsData = (itemsResponse.data ?? []).filter((item) =>
        categoriesData.some((category) => category.id === item.category_id),
      );

      setMenu(menuData);
      setCategories(categoriesData);
      setItems(itemsData);
      setAnalytics(analyticsResponse.data ?? []);
      setForm({
        title: menuData.title,
        subtitle: menuData.subtitle,
        description: menuData.description,
        slug: menuData.slug,
        cover_image_url: menuData.cover_image_url ?? "",
        pdf_url: menuData.pdf_url ?? "",
        is_active: menuData.is_active,
        show_prices: menuData.show_prices,
        enable_preorder: menuData.enable_preorder,
      });
      setLoading(false);
    };

    void fetchData();
  }, [restaurant]);

  const publicUrl = useMemo(() => (form.slug ? `${window.location.origin}/menu/${form.slug}` : ""), [form.slug]);

  const categoryMap = useMemo<CategoryWithItems[]>(() => {
    return [...categories]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((category) => ({
        ...category,
        items: [...items].filter((item) => item.category_id === category.id).sort((a, b) => a.sort_order - b.sort_order),
      }));
  }, [categories, items]);

  const analyticsSummary = useMemo(
    () => ({
      itemViews: analytics.filter((entry) => entry.event_type === "item_view").length,
      itemClicks: analytics.filter((entry) => entry.event_type === "item_click").length,
      upsellClicks: analytics.filter((entry) => entry.event_type === "upsell_click").length,
    }),
    [analytics],
  );

  const persistMenu = async (nextData?: Partial<MenuFormState>) => {
    if (!restaurant?.id) return null;

    const payload: MenuInsert = {
      restaurant_id: restaurant.id,
      title: nextData?.title ?? form.title,
      subtitle: nextData?.subtitle ?? form.subtitle,
      description: nextData?.description ?? form.description,
      slug: sanitizeSlug(nextData?.slug ?? form.slug),
      cover_image_url: (nextData?.cover_image_url ?? form.cover_image_url) || null,
      pdf_url: (nextData?.pdf_url ?? form.pdf_url) || null,
      is_active: nextData?.is_active ?? form.is_active,
      show_prices: nextData?.show_prices ?? form.show_prices,
      enable_preorder: nextData?.enable_preorder ?? form.enable_preorder,
    };

    const response = menu
      ? await supabase.from("digital_menus").update(payload).eq("id", menu.id).select("*").single()
      : await supabase.from("digital_menus").insert(payload).select("*").single();

    if (response.error) {
      toast.error("Erro ao salvar menu digital");
      return null;
    }

    const saved = response.data;
    setMenu(saved);
    setForm({
      title: saved.title,
      subtitle: saved.subtitle,
      description: saved.description,
      slug: saved.slug,
      cover_image_url: saved.cover_image_url ?? "",
      pdf_url: saved.pdf_url ?? "",
      is_active: saved.is_active,
      show_prices: saved.show_prices,
      enable_preorder: saved.enable_preorder,
    });
    return saved;
  };

  const handleSaveMenu = async () => {
    setSaving(true);
    const saved = await persistMenu();
    setSaving(false);
    if (saved) toast.success("Menu digital salvo");
  };

  const addCategory = async () => {
    const currentMenu = menu ?? (await persistMenu());
    if (!currentMenu) return;

    const payload: CategoryInsert = {
      menu_id: currentMenu.id,
      name: `Categoria ${categories.length + 1}`,
      description: "",
      sort_order: categories.length + 1,
      is_active: true,
    };

    const response = await supabase.from("digital_menu_categories").insert(payload).select("*").single();

    if (response.error) {
      toast.error("Erro ao criar categoria");
      return;
    }

    setCategories((prev) => [...prev, response.data]);
  };

  const updateCategory = async (categoryId: string, patch: CategoryUpdate) => {
    setCategories((prev) => prev.map((category) => (category.id === categoryId ? { ...category, ...patch } : category)));

    const { error } = await supabase.from("digital_menu_categories").update(patch).eq("id", categoryId);
    if (error) toast.error("Erro ao atualizar categoria");
  };

  const removeCategory = async (categoryId: string) => {
    const response = await supabase.from("digital_menu_categories").delete().eq("id", categoryId);
    if (response.error) {
      toast.error("Erro ao remover categoria");
      return;
    }
    setCategories((prev) => prev.filter((category) => category.id !== categoryId));
    setItems((prev) => prev.filter((item) => item.category_id !== categoryId));
  };

  const addItem = async (categoryId: string) => {
    const categoryItems = items.filter((item) => item.category_id === categoryId);
    const payload: ItemInsert = {
      category_id: categoryId,
      name: `Novo item ${categoryItems.length + 1}`,
      description: "",
      price_cents: null,
      badge: "",
      pairing_suggestion: "",
      upsell_text: "",
      is_featured: false,
      is_best_seller: false,
      is_active: true,
      sort_order: categoryItems.length + 1,
    };

    const response = await supabase.from("digital_menu_items").insert(payload).select("*").single();

    if (response.error) {
      toast.error("Erro ao criar item");
      return;
    }

    setItems((prev) => [...prev, response.data]);
  };

  const updateItem = async (itemId: string, patch: ItemUpdate) => {
    setItems((prev) => prev.map((item) => (item.id === itemId ? { ...item, ...patch } : item)));

    const { error } = await supabase.from("digital_menu_items").update(patch).eq("id", itemId);
    if (error) toast.error("Erro ao atualizar item");
  };

  const removeItem = async (itemId: string) => {
    const response = await supabase.from("digital_menu_items").delete().eq("id", itemId);
    if (response.error) {
      toast.error("Erro ao remover item");
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const uploadPublicFile = async (file: File, folder: string) => {
    const extension = file.name.split(".").pop() ?? "file";
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
    const { error } = await supabase.storage
      .from("restaurant-images")
      .upload(path, file, { upsert: true, contentType: file.type });
    if (error) throw error;
    return supabase.storage.from("restaurant-images").getPublicUrl(path).data.publicUrl;
  };

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !restaurant?.id) return;
    setUploadingPdf(true);
    try {
      const url = await uploadPublicFile(file, `${restaurant.id}/digital-menu/pdfs`);
      await persistMenu({ pdf_url: url });
      toast.success("PDF enviado");
    } catch {
      toast.error("Erro ao enviar PDF");
    } finally {
      setUploadingPdf(false);
      event.target.value = "";
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>, itemId?: string) => {
    const file = event.target.files?.[0];
    if (!file || !restaurant?.id) return;
    setUploadingImage(itemId ?? "cover");
    try {
      const url = await uploadPublicFile(file, `${restaurant.id}/digital-menu/images`);
      if (itemId) await updateItem(itemId, { image_url: url });
      else await persistMenu({ cover_image_url: url });
      toast.success("Imagem enviada");
    } catch {
      toast.error("Erro ao enviar imagem");
    } finally {
      setUploadingImage(null);
      event.target.value = "";
    }
  };

  if (restaurantLoading || loading) {
    return (
      <div className="container py-12">
        <div className="h-64 animate-pulse rounded-xl bg-muted" />
      </div>
    );
  }

  if (!restaurant) {
    return <div className="container py-20 text-center text-muted-foreground">Nenhum restaurante encontrado.</div>;
  }

  return (
    <div className="container max-w-6xl py-8 sm:py-12">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button variant="ghost" size="sm" className="mb-3 gap-2" onClick={() => navigate("/admin")}>
            <ArrowLeft className="h-4 w-4" />
            Voltar
          </Button>
          <h1 className="font-serif text-3xl font-bold">Menu Digital</h1>
          <p className="text-muted-foreground">Edite o cardápio estruturado, suba PDF e publique um link com QR code.</p>
        </div>
        {addonActive && (
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(publicUrl);
                toast.success("Link copiado");
              }}
              className="gap-2"
            >
              <Copy className="h-4 w-4" />
              Copiar link
            </Button>
            <a href={publicUrl} target="_blank" rel="noreferrer">
              <Button variant="outline" className="gap-2">
                <ExternalLink className="h-4 w-4" />
                Abrir
              </Button>
            </a>
            <Button onClick={handleSaveMenu} disabled={saving} className="gap-2">
              <Save className="h-4 w-4" />
              {saving ? "Salvando..." : "Salvar"}
            </Button>
          </div>
        )}
      </div>

      {!addonActive ? (
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary" />
              Menu Digital
            </CardTitle>
            <CardDescription>Ative o add-on mensal para liberar link público, QR code, PDF e editor do cardápio.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-2xl font-bold text-primary">
                R$ 79<span className="text-sm font-normal text-muted-foreground">/mês</span>
              </p>
              <p className="text-sm text-muted-foreground">Cobrança simples como add-on mensal.</p>
            </div>
            <Link to="/admin/subscription">
              <Button>Ativar add-on</Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.4fr_0.9fr]">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Configuração do menu</CardTitle>
                <CardDescription>Defina o link público, capa, PDF e regras básicas.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Título</Label>
                    <Input value={form.title} onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))} />
                  </div>
                  <div className="space-y-2">
                    <Label>Subtítulo</Label>
                    <Input value={form.subtitle} onChange={(e) => setForm((prev) => ({ ...prev, subtitle: e.target.value }))} />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>Slug público</Label>
                  <Input
                    value={form.slug}
                    onChange={(e) => setForm((prev) => ({ ...prev, slug: sanitizeSlug(e.target.value) }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Descrição</Label>
                  <Textarea rows={3} value={form.description} onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label>Capa do menu</Label>
                    <div className="flex gap-2">
                      <Input
                        value={form.cover_image_url}
                        onChange={(e) => setForm((prev) => ({ ...prev, cover_image_url: e.target.value }))}
                        placeholder="URL da imagem"
                      />
                      <Label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm">
                        <Upload className="h-4 w-4" />
                        {uploadingImage === "cover" ? "Enviando..." : "Upload"}
                        <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageUpload(e)} />
                      </Label>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>PDF do cardápio</Label>
                    <div className="flex gap-2">
                      <Input
                        value={form.pdf_url}
                        onChange={(e) => setForm((prev) => ({ ...prev, pdf_url: e.target.value }))}
                        placeholder="URL do PDF"
                      />
                      <Label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm">
                        <FileText className="h-4 w-4" />
                        {uploadingPdf ? "Enviando..." : "PDF"}
                        <input type="file" accept="application/pdf" className="hidden" onChange={handlePdfUpload} />
                      </Label>
                    </div>
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <Label>Publicado</Label>
                      <p className="text-xs text-muted-foreground">Libera o acesso público</p>
                    </div>
                    <Switch checked={form.is_active} onCheckedChange={(checked) => setForm((prev) => ({ ...prev, is_active: checked }))} />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <Label>Mostrar preços</Label>
                      <p className="text-xs text-muted-foreground">Exibe valores no cardápio</p>
                    </div>
                    <Switch checked={form.show_prices} onCheckedChange={(checked) => setForm((prev) => ({ ...prev, show_prices: checked }))} />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border p-4">
                    <div>
                      <Label>Pré-pedido</Label>
                      <p className="text-xs text-muted-foreground">Sinalização do MVP</p>
                    </div>
                    <Switch checked={form.enable_preorder} onCheckedChange={(checked) => setForm((prev) => ({ ...prev, enable_preorder: checked }))} />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Menu estruturado</CardTitle>
                  <CardDescription>Crie categorias e itens com destaque, harmonização e upsell.</CardDescription>
                </div>
                <Button variant="outline" onClick={addCategory} className="gap-2">
                  <Plus className="h-4 w-4" />
                  Categoria
                </Button>
              </CardHeader>
              <CardContent className="space-y-6">
                {categoryMap.length === 0 ? (
                  <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
                    Comece adicionando a primeira categoria.
                  </div>
                ) : (
                  categoryMap.map((category) => (
                    <div key={category.id} className="rounded-2xl border p-4">
                      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="grid flex-1 gap-3 sm:grid-cols-2">
                          <Input
                            value={category.name}
                            onChange={(e) => void updateCategory(category.id, { name: e.target.value })}
                            placeholder="Nome da categoria"
                          />
                          <Input
                            value={category.description}
                            onChange={(e) => void updateCategory(category.id, { description: e.target.value })}
                            placeholder="Descrição da categoria"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge variant={category.is_active ? "default" : "outline"}>{category.is_active ? "Ativa" : "Oculta"}</Badge>
                          <Switch
                            checked={category.is_active}
                            onCheckedChange={(checked) => void updateCategory(category.id, { is_active: checked })}
                          />
                          <Button variant="ghost" size="icon" onClick={() => void removeCategory(category.id)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                      <div className="space-y-4">
                        {category.items.map((item) => (
                          <div key={item.id} className="rounded-xl border bg-muted/30 p-4">
                            <div className="mb-3 flex items-center justify-between">
                              <p className="text-sm font-medium">Item do cardápio</p>
                              <Button variant="ghost" size="icon" onClick={() => void removeItem(item.id)}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                              <Input
                                value={item.name}
                                onChange={(e) => void updateItem(item.id, { name: e.target.value })}
                                placeholder="Nome"
                              />
                              <Input
                                value={item.price_cents ? (item.price_cents / 100).toFixed(2).replace(".", ",") : ""}
                                onChange={(e) => void updateItem(item.id, { price_cents: parsePrice(e.target.value) })}
                                placeholder="Preço"
                              />
                              <Textarea
                                value={item.description}
                                onChange={(e) => void updateItem(item.id, { description: e.target.value })}
                                placeholder="Descrição"
                              />
                              <div className="space-y-2">
                                <Input
                                  value={item.badge}
                                  onChange={(e) => void updateItem(item.id, { badge: e.target.value })}
                                  placeholder="Badge ex: Mais pedido"
                                />
                                <Input
                                  value={item.pairing_suggestion}
                                  onChange={(e) => void updateItem(item.id, { pairing_suggestion: e.target.value })}
                                  placeholder="Sugestão de harmonização"
                                />
                              </div>
                              <Input
                                value={item.upsell_text}
                                onChange={(e) => void updateItem(item.id, { upsell_text: e.target.value })}
                                placeholder="Upsell ex: Adicione um drink da casa"
                                className="sm:col-span-2"
                              />
                              <div className="flex gap-2 sm:col-span-2">
                                <Input
                                  value={item.image_url ?? ""}
                                  onChange={(e) => void updateItem(item.id, { image_url: e.target.value })}
                                  placeholder="URL da foto do item"
                                />
                                <Label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm">
                                  <Upload className="h-4 w-4" />
                                  {uploadingImage === item.id ? "Enviando..." : "Upload"}
                                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageUpload(e, item.id)} />
                                </Label>
                              </div>
                            </div>
                            <div className="mt-3 flex flex-wrap gap-4">
                              <label className="flex items-center gap-2 text-sm">
                                <Switch checked={item.is_featured} onCheckedChange={(checked) => void updateItem(item.id, { is_featured: checked })} />
                                Destaque
                              </label>
                              <label className="flex items-center gap-2 text-sm">
                                <Switch
                                  checked={item.is_best_seller}
                                  onCheckedChange={(checked) => void updateItem(item.id, { is_best_seller: checked })}
                                />
                                Mais pedido
                              </label>
                              <label className="flex items-center gap-2 text-sm">
                                <Switch checked={item.is_active} onCheckedChange={(checked) => void updateItem(item.id, { is_active: checked })} />
                                Ativo
                              </label>
                            </div>
                          </div>
                        ))}
                        <Button variant="secondary" onClick={() => void addItem(category.id)} className="gap-2">
                          <Plus className="h-4 w-4" />
                          Adicionar item
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>

          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Link público + QR</CardTitle>
                <CardDescription>Use na mesa, Instagram e mensagens.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-2xl border bg-card p-4 text-center">
                  <QRCodeSVG value={publicUrl || window.location.origin} size={180} bgColor="transparent" fgColor="hsl(var(--foreground))" includeMargin />
                </div>
                <div className="rounded-lg border p-3">
                  <p className="mb-1 text-xs font-medium text-muted-foreground">Link público</p>
                  <p className="break-all text-sm text-foreground">{publicUrl}</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="flex-1 gap-2"
                    onClick={() => {
                      void navigator.clipboard.writeText(publicUrl);
                      toast.success("Link copiado");
                    }}
                  >
                    <Copy className="h-4 w-4" />
                    Copiar
                  </Button>
                  <a href={publicUrl} target="_blank" rel="noreferrer" className="flex-1">
                    <Button variant="outline" className="w-full gap-2">
                      <ExternalLink className="h-4 w-4" />
                      Abrir
                    </Button>
                  </a>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Métricas iniciais</CardTitle>
                <CardDescription>Base do MVP para acompanhar interesse e upsell.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <span className="text-sm text-muted-foreground">Visualizações de item</span>
                  <span className="font-semibold">{analyticsSummary.itemViews}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <span className="text-sm text-muted-foreground">Cliques em item</span>
                  <span className="font-semibold">{analyticsSummary.itemClicks}</span>
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <span className="text-sm text-muted-foreground">Cliques de upsell</span>
                  <span className="font-semibold">{analyticsSummary.upsellClicks}</span>
                </div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Formato híbrido</CardTitle>
                <CardDescription>O MVP suporta menu estruturado e PDF no mesmo link.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm text-muted-foreground">
                <p>• Use o PDF como solução rápida.</p>
                <p>• Use o menu estruturado para vender mais com destaques e upsell.</p>
                <p>• O pré-pedido fica sinalizado para evolução nas próximas etapas.</p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
};

export default DigitalMenuAdmin;
