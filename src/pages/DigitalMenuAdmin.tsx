import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useUserRestaurant } from "@/hooks/useUserRestaurant";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { ArrowLeft, Copy, ExternalLink, FileText, Plus, QrCode, Save, Trash2, Upload, Sparkles } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";

type MenuRow = {
  id: string;
  restaurant_id: string;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  cover_image_url: string | null;
  pdf_url: string | null;
  is_active: boolean;
  show_prices: boolean;
  enable_preorder: boolean;
};

type CategoryRow = {
  id: string;
  menu_id: string;
  name: string;
  description: string;
  sort_order: number;
  is_active: boolean;
};

type ItemRow = {
  id: string;
  category_id: string;
  name: string;
  description: string;
  price_cents: number | null;
  image_url: string | null;
  badge: string;
  pairing_suggestion: string;
  upsell_text: string;
  is_featured: boolean;
  is_best_seller: boolean;
  is_active: boolean;
  sort_order: number;
};

type AnalyticsRow = {
  event_type: string;
  item_id: string | null;
};

type CategoryWithItems = CategoryRow & { items: ItemRow[] };

const formatPrice = (cents: number | null) => {
  if (cents === null || Number.isNaN(cents)) return "";
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
};

const parsePrice = (value: string) => {
  if (!value.trim()) return null;
  const normalized = value.replace(/\./g, "").replace(",", ".").replace(/[^\d.]/g, "");
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? Math.round(parsed * 100) : null;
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
  const [form, setForm] = useState({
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
      const [menuRes, addonsRes, analyticsRes] = await Promise.all([
        supabase.from("digital_menus" as any).select("*").eq("restaurant_id", restaurant.id).maybeSingle(),
        supabase.from("restaurant_addons" as any).select("status, addon_definitions(slug)").eq("restaurant_id", restaurant.id),
        supabase.from("digital_menu_analytics" as any).select("event_type, item_id").eq("menu_id", "00000000-0000-0000-0000-000000000000"),
      ]);

      const activeAddon = (addonsRes.data ?? []).some((row: any) => row.status !== "cancelled" && row.addon_definitions?.slug === "digital-menu");
      setAddonActive(activeAddon);

      const menuData = menuRes.data as MenuRow | null;
      if (!menuData) {
        setMenu(null);
        setCategories([]);
        setItems([]);
        setAnalytics([]);
        setForm((prev) => ({
          ...prev,
          title: restaurant.name,
          subtitle: "Cardápio digital",
          description: restaurant.description ?? "",
          slug: `${restaurant.slug ?? "menu"}-menu`,
          cover_image_url: restaurant.images?.[0] ?? "",
          pdf_url: "",
          is_active: false,
        }));
        setLoading(false);
        return;
      }

      const [categoriesRes, itemsRes, menuAnalyticsRes] = await Promise.all([
        supabase.from("digital_menu_categories" as any).select("*").eq("menu_id", menuData.id).order("sort_order"),
        supabase.from("digital_menu_items" as any).select("*").order("sort_order"),
        supabase.from("digital_menu_analytics" as any).select("event_type, item_id").eq("menu_id", menuData.id),
      ]);

      setMenu(menuData);
      setCategories((categoriesRes.data ?? []) as CategoryRow[]);
      setItems(((itemsRes.data ?? []) as ItemRow[]).filter((item) => (categoriesRes.data ?? []).some((category: CategoryRow) => category.id === item.category_id)));
      setAnalytics((menuAnalyticsRes.data ?? []) as AnalyticsRow[]);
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

    fetchData();
  }, [restaurant?.id]);

  const publicUrl = useMemo(() => {
    if (!form.slug) return "";
    return `${window.location.origin}/menu/${form.slug}`;
  }, [form.slug]);

  const categoryMap = useMemo<CategoryWithItems[]>(() => {
    return categories
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((category) => ({
        ...category,
        items: items
          .filter((item) => item.category_id === category.id)
          .sort((a, b) => a.sort_order - b.sort_order),
      }));
  }, [categories, items]);

  const analyticsSummary = useMemo(() => {
    const itemViews = analytics.filter((entry) => entry.event_type === "item_view").length;
    const itemClicks = analytics.filter((entry) => entry.event_type === "item_click").length;
    const upsellClicks = analytics.filter((entry) => entry.event_type === "upsell_click").length;
    return { itemViews, itemClicks, upsellClicks };
  }, [analytics]);

  const persistMenu = async (nextData?: Partial<MenuRow>) => {
    if (!restaurant?.id) return null;
    const payload = {
      restaurant_id: restaurant.id,
      title: nextData?.title ?? form.title,
      subtitle: nextData?.subtitle ?? form.subtitle,
      description: nextData?.description ?? form.description,
      slug: (nextData?.slug ?? form.slug).trim().toLowerCase().replace(/[^a-z0-9-]/g, "-"),
      cover_image_url: nextData?.cover_image_url ?? form.cover_image_url || null,
      pdf_url: nextData?.pdf_url ?? form.pdf_url || null,
      is_active: nextData?.is_active ?? form.is_active,
      show_prices: nextData?.show_prices ?? form.show_prices,
      enable_preorder: nextData?.enable_preorder ?? form.enable_preorder,
    };

    const query = menu
      ? supabase.from("digital_menus" as any).update(payload).eq("id", menu.id).select().single()
      : supabase.from("digital_menus" as any).insert(payload).select().single();

    const { data, error } = await query;
    if (error) {
      toast.error("Erro ao salvar menu digital");
      return null;
    }

    const saved = data as MenuRow;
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
    const currentMenu = menu ?? await persistMenu();
    if (!currentMenu) return;
    const sortOrder = categories.length + 1;
    const { data, error } = await supabase.from("digital_menu_categories" as any).insert({
      menu_id: currentMenu.id,
      name: `Categoria ${sortOrder}`,
      description: "",
      sort_order: sortOrder,
      is_active: true,
    }).select().single();
    if (error) {
      toast.error("Erro ao criar categoria");
      return;
    }
    setCategories((prev) => [...prev, data as CategoryRow]);
  };

  const updateCategory = async (categoryId: string, patch: Partial<CategoryRow>) => {
    setCategories((prev) => prev.map((category) => category.id === categoryId ? { ...category, ...patch } : category));
    await supabase.from("digital_menu_categories" as any).update(patch).eq("id", categoryId);
  };

  const removeCategory = async (categoryId: string) => {
    const { error } = await supabase.from("digital_menu_categories" as any).delete().eq("id", categoryId);
    if (error) {
      toast.error("Erro ao remover categoria");
      return;
    }
    setCategories((prev) => prev.filter((category) => category.id !== categoryId));
    setItems((prev) => prev.filter((item) => item.category_id !== categoryId));
  };

  const addItem = async (categoryId: string) => {
    const categoryItems = items.filter((item) => item.category_id === categoryId);
    const { data, error } = await supabase.from("digital_menu_items" as any).insert({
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
    }).select().single();
    if (error) {
      toast.error("Erro ao criar item");
      return;
    }
    setItems((prev) => [...prev, data as ItemRow]);
  };

  const updateItem = async (itemId: string, patch: Partial<ItemRow>) => {
    setItems((prev) => prev.map((item) => item.id === itemId ? { ...item, ...patch } : item));
    await supabase.from("digital_menu_items" as any).update(patch).eq("id", itemId);
  };

  const removeItem = async (itemId: string) => {
    const { error } = await supabase.from("digital_menu_items" as any).delete().eq("id", itemId);
    if (error) {
      toast.error("Erro ao remover item");
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const uploadPublicFile = async (file: File, folder: string) => {
    const extension = file.name.split(".").pop();
    const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2)}.${extension}`;
    const { error } = await supabase.storage.from("restaurant-images").upload(path, file, { upsert: true, contentType: file.type });
    if (error) throw error;
    const { data } = supabase.storage.from("restaurant-images").getPublicUrl(path);
    return data.publicUrl;
  };

  const handlePdfUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !restaurant?.id) return;
    setUploadingPdf(true);
    try {
      const url = await uploadPublicFile(file, `${restaurant.id}/digital-menu/pdfs`);
      setForm((prev) => ({ ...prev, pdf_url: url }));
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
    const target = itemId ?? "cover";
    setUploadingImage(target);
    try {
      const url = await uploadPublicFile(file, `${restaurant.id}/digital-menu/images`);
      if (itemId) {
        await updateItem(itemId, { image_url: url });
      } else {
        setForm((prev) => ({ ...prev, cover_image_url: url }));
        await persistMenu({ cover_image_url: url });
      }
      toast.success("Imagem enviada");
    } catch {
      toast.error("Erro ao enviar imagem");
    } finally {
      setUploadingImage(null);
      event.target.value = "";
    }
  };

  const copyLink = async () => {
    await navigator.clipboard.writeText(publicUrl);
    toast.success("Link copiado");
  };

  if (restaurantLoading || loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!restaurant) {
    return <div className="container py-20 text-center text-muted-foreground">Nenhum restaurante encontrado.</div>;
  }

  if (!addonActive) {
    return (
      <div className="container max-w-3xl py-12">
        <Button variant="ghost" size="sm" className="mb-6 gap-2" onClick={() => navigate("/admin")}> <ArrowLeft className="h-4 w-4" /> Voltar </Button>
        <Card className="border-primary/20 bg-primary/5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5 text-primary" />Menu Digital</CardTitle>
            <CardDescription>Ative o add-on mensal para liberar link público, QR code, PDF e editor do cardápio.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-2xl font-bold text-primary">R$ 79<span className="text-sm font-normal text-muted-foreground">/mês</span></p>
              <p className="text-sm text-muted-foreground">Cobrança simples como add-on mensal.</p>
            </div>
            <Link to="/admin/subscription"><Button>Ativar add-on</Button></Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="container max-w-6xl py-8 sm:py-12">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Button variant="ghost" size="sm" className="mb-3 gap-2" onClick={() => navigate("/admin")}> <ArrowLeft className="h-4 w-4" /> Voltar </Button>
          <h1 className="font-serif text-3xl font-bold">Menu Digital</h1>
          <p className="text-muted-foreground">Edite o cardápio estruturado, suba PDF e publique um link com QR code.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={copyLink} className="gap-2"><Copy className="h-4 w-4" />Copiar link</Button>
          <a href={publicUrl} target="_blank" rel="noreferrer"><Button variant="outline" className="gap-2"><ExternalLink className="h-4 w-4" />Abrir</Button></a>
          <Button onClick={handleSaveMenu} disabled={saving} className="gap-2"><Save className="h-4 w-4" />{saving ? "Salvando..." : "Salvar"}</Button>
        </div>
      </div>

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
                <Input value={form.slug} onChange={(e) => setForm((prev) => ({ ...prev, slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-") }))} />
              </div>
              <div className="space-y-2">
                <Label>Descrição</Label>
                <Textarea rows={3} value={form.description} onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label>Capa do menu</Label>
                  <div className="flex gap-2">
                    <Input value={form.cover_image_url} onChange={(e) => setForm((prev) => ({ ...prev, cover_image_url: e.target.value }))} placeholder="URL da imagem" />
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
                    <Input value={form.pdf_url} onChange={(e) => setForm((prev) => ({ ...prev, pdf_url: e.target.value }))} placeholder="URL do PDF" />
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
                    <p className="text-xs text-muted-foreground">Sinalizar recurso em breve</p>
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
                <CardDescription>Crie categorias e itens com destaques, pairing e upsell.</CardDescription>
              </div>
              <Button variant="outline" onClick={addCategory} className="gap-2"><Plus className="h-4 w-4" />Categoria</Button>
            </CardHeader>
            <CardContent className="space-y-6">
              {categoryMap.length === 0 ? (
                <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Comece adicionando a primeira categoria.</div>
              ) : categoryMap.map((category) => (
                <div key={category.id} className="rounded-2xl border p-4">
                  <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="grid flex-1 gap-3 sm:grid-cols-2">
                      <Input value={category.name} onChange={(e) => void updateCategory(category.id, { name: e.target.value })} placeholder="Nome da categoria" />
                      <Input value={category.description} onChange={(e) => void updateCategory(category.id, { description: e.target.value })} placeholder="Descrição da categoria" />
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={category.is_active ? "default" : "outline"}>{category.is_active ? "Ativa" : "Oculta"}</Badge>
                      <Switch checked={category.is_active} onCheckedChange={(checked) => void updateCategory(category.id, { is_active: checked })} />
                      <Button variant="ghost" size="icon" onClick={() => void removeCategory(category.id)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </div>
                  <div className="space-y-4">
                    {category.items.map((item) => (
                      <div key={item.id} className="rounded-xl border bg-muted/30 p-4">
                        <div className="mb-3 flex items-center justify-between">
                          <p className="text-sm font-medium">Item do cardápio</p>
                          <Button variant="ghost" size="icon" onClick={() => void removeItem(item.id)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Input value={item.name} onChange={(e) => void updateItem(item.id, { name: e.target.value })} placeholder="Nome" />
                          <Input value={item.price_cents ? (item.price_cents / 100).toFixed(2).replace(".", ",") : ""} onChange={(e) => void updateItem(item.id, { price_cents: parsePrice(e.target.value) })} placeholder="Preço" />
                          <Textarea value={item.description} onChange={(e) => void updateItem(item.id, { description: e.target.value })} placeholder="Descrição" />
                          <div className="space-y-2">
                            <Input value={item.badge} onChange={(e) => void updateItem(item.id, { badge: e.target.value })} placeholder="Badge ex: Mais pedido" />
                            <Input value={item.pairing_suggestion} onChange={(e) => void updateItem(item.id, { pairing_suggestion: e.target.value })} placeholder="Sugestão de harmonização" />
                          </div>
                          <Input value={item.upsell_text} onChange={(e) => void updateItem(item.id, { upsell_text: e.target.value })} placeholder="Upsell ex: Adicione um drink da casa" className="sm:col-span-2" />
                          <div className="sm:col-span-2 flex gap-2">
                            <Input value={item.image_url ?? ""} onChange={(e) => void updateItem(item.id, { image_url: e.target.value })} placeholder="URL da foto do item" />
                            <Label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-input px-3 text-sm">
                              <Upload className="h-4 w-4" />
                              {uploadingImage === item.id ? "Enviando..." : "Upload"}
                              <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleImageUpload(e, item.id)} />
                            </Label>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-4">
                          <label className="flex items-center gap-2 text-sm"><Switch checked={item.is_featured} onCheckedChange={(checked) => void updateItem(item.id, { is_featured: checked })} />Destaque</label>
                          <label className="flex items-center gap-2 text-sm"><Switch checked={item.is_best_seller} onCheckedChange={(checked) => void updateItem(item.id, { is_best_seller: checked })} />Mais pedido</label>
                          <label className="flex items-center gap-2 text-sm"><Switch checked={item.is_active} onCheckedChange={(checked) => void updateItem(item.id, { is_active: checked })} />Ativo</label>
                        </div>
                      </div>
                    ))}
                    <Button variant="secondary" onClick={() => void addItem(category.id)} className="gap-2"><Plus className="h-4 w-4" />Adicionar item</Button>
                  </div>
                </div>
              ))}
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
                <Button variant="outline" className="flex-1 gap-2" onClick={copyLink}><Copy className="h-4 w-4" />Copiar</Button>
                <a href={publicUrl} target="_blank" rel="noreferrer" className="flex-1"><Button variant="outline" className="w-full gap-2"><ExternalLink className="h-4 w-4" />Abrir</Button></a>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Métricas iniciais</CardTitle>
              <CardDescription>Base do MVP para acompanhar interesse e upsell.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-center justify-between rounded-lg border p-3"><span className="text-sm text-muted-foreground">Visualizações de item</span><span className="font-semibold">{analyticsSummary.itemViews}</span></div>
              <div className="flex items-center justify-between rounded-lg border p-3"><span className="text-sm text-muted-foreground">Cliques em item</span><span className="font-semibold">{analyticsSummary.itemClicks}</span></div>
              <div className="flex items-center justify-between rounded-lg border p-3"><span className="text-sm text-muted-foreground">Cliques de upsell</span><span className="font-semibold">{analyticsSummary.upsellClicks}</span></div>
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
    </div>
  );
};

export default DigitalMenuAdmin;
