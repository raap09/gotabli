import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ExternalLink, Eye, FileText, Flame, QrCode, Sparkles, Wine } from "lucide-react";
import { toast } from "sonner";

type MenuRow = {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  slug: string;
  cover_image_url: string | null;
  pdf_url: string | null;
  show_prices: boolean;
  enable_preorder: boolean;
  restaurant_id: string;
};

type CategoryRow = {
  id: string;
  menu_id: string;
  name: string;
  description: string;
  sort_order: number;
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
};

const formatPrice = (cents: number | null) => {
  if (cents === null) return "";
  return `R$ ${(cents / 100).toFixed(2).replace(".", ",")}`;
};

const DigitalMenuPublic = () => {
  const { slug } = useParams<{ slug: string }>();
  const [loading, setLoading] = useState(true);
  const [menu, setMenu] = useState<MenuRow | null>(null);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [items, setItems] = useState<ItemRow[]>([]);

  useEffect(() => {
    if (!slug) return;
    const fetchMenu = async () => {
      const { data: menuData } = await supabase.from("digital_menus" as any).select("*").eq("slug", slug).eq("is_active", true).maybeSingle();
      if (!menuData) {
        setMenu(null);
        setLoading(false);
        return;
      }

      const [categoriesRes, itemsRes] = await Promise.all([
        supabase.from("digital_menu_categories" as any).select("*").eq("menu_id", menuData.id).eq("is_active", true).order("sort_order"),
        supabase.from("digital_menu_items" as any).select("*").eq("is_active", true).order("sort_order"),
      ]);

      setMenu(menuData as MenuRow);
      const categoriesData = (categoriesRes.data ?? []) as CategoryRow[];
      setCategories(categoriesData);
      setItems(((itemsRes.data ?? []) as ItemRow[]).filter((item) => categoriesData.some((category) => category.id === item.category_id)));
      setLoading(false);

      await supabase.from("digital_menu_analytics" as any).insert({
        menu_id: menuData.id,
        event_type: "menu_view",
        event_source: "public_link",
        metadata: { slug },
      });
    };

    fetchMenu();
  }, [slug]);

  const groupedCategories = useMemo(() => categories.map((category) => ({
    ...category,
    items: items.filter((item) => item.category_id === category.id),
  })), [categories, items]);

  const trackItem = async (item: ItemRow, eventType: string) => {
    if (!menu) return;
    await supabase.from("digital_menu_analytics" as any).insert({
      menu_id: menu.id,
      item_id: item.id,
      event_type: eventType,
      event_source: "public_link",
      metadata: { item_name: item.name },
    });
  };

  if (loading) {
    return <div className="container py-12"><div className="h-64 animate-pulse rounded-xl bg-muted" /></div>;
  }

  if (!menu) {
    return <div className="container py-20 text-center text-muted-foreground">Menu digital não encontrado.</div>;
  }

  return (
    <main className="min-h-screen bg-background">
      <section className="relative overflow-hidden border-b bg-card">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,hsl(var(--primary)/0.16),transparent_35%),radial-gradient(circle_at_bottom_right,hsl(var(--accent)/0.18),transparent_35%)]" />
        <div className="container relative py-8 sm:py-12">
          <div className="grid gap-6 md:grid-cols-[1.2fr_0.8fr] md:items-center">
            <div>
              <Badge className="mb-3 gap-2"><QrCode className="h-3.5 w-3.5" />Menu Digital</Badge>
              <h1 className="max-w-2xl font-serif text-4xl font-bold tracking-tight">{menu.title}</h1>
              {menu.subtitle && <p className="mt-3 text-lg text-muted-foreground">{menu.subtitle}</p>}
              {menu.description && <p className="mt-4 max-w-2xl text-sm text-muted-foreground">{menu.description}</p>}
              <div className="mt-5 flex flex-wrap gap-2">
                {menu.pdf_url && <a href={menu.pdf_url} target="_blank" rel="noreferrer"><Button variant="outline" className="gap-2"><FileText className="h-4 w-4" />Abrir PDF</Button></a>}
                {menu.enable_preorder && <Badge variant="secondary">Pré-pedido em breve</Badge>}
              </div>
            </div>
            <div className="overflow-hidden rounded-3xl border bg-muted/40 shadow-sm">
              {menu.cover_image_url ? (
                <img src={menu.cover_image_url} alt={menu.title} className="h-full max-h-[320px] w-full object-cover" loading="lazy" />
              ) : (
                <div className="flex min-h-[260px] items-center justify-center text-muted-foreground">Sem capa</div>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="container py-8 sm:py-10">
        <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
          {groupedCategories.map((category) => (
            <a key={category.id} href={`#${category.id}`} className="whitespace-nowrap rounded-full border bg-card px-4 py-2 text-sm text-foreground">{category.name}</a>
          ))}
        </div>

        <div className="space-y-10">
          {groupedCategories.map((category) => (
            <section key={category.id} id={category.id}>
              <div className="mb-4">
                <h2 className="font-serif text-2xl font-semibold">{category.name}</h2>
                {category.description && <p className="text-sm text-muted-foreground">{category.description}</p>}
              </div>
              <div className="grid gap-4">
                {category.items.map((item) => (
                  <Card key={item.id} className="overflow-hidden" onMouseEnter={() => void trackItem(item, "item_view")}>
                    <CardContent className="grid gap-4 p-4 sm:grid-cols-[120px_1fr] sm:p-5">
                      <div className="overflow-hidden rounded-2xl bg-muted">
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.name} className="h-28 w-full object-cover sm:h-full" loading="lazy" />
                        ) : (
                          <div className="flex h-28 items-center justify-center text-muted-foreground"><Sparkles className="h-5 w-5" /></div>
                        )}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-semibold">{item.name}</h3>
                              {item.badge && <Badge variant="secondary">{item.badge}</Badge>}
                              {item.is_featured && <Badge variant="outline" className="gap-1"><Flame className="h-3 w-3" />Destaque</Badge>}
                              {item.is_best_seller && <Badge className="gap-1"><Eye className="h-3 w-3" />Mais pedido</Badge>}
                            </div>
                            {item.description && <p className="mt-2 text-sm text-muted-foreground">{item.description}</p>}
                          </div>
                          {menu.show_prices && item.price_cents !== null && <p className="text-base font-semibold text-primary">{formatPrice(item.price_cents)}</p>}
                        </div>

                        {(item.pairing_suggestion || item.upsell_text) && <div className="mt-4 grid gap-2 sm:grid-cols-2">
                          {item.pairing_suggestion && <div className="rounded-xl border bg-muted/50 p-3 text-sm"><p className="mb-1 flex items-center gap-2 font-medium"><Wine className="h-4 w-4 text-accent" />Harmonização</p><p className="text-muted-foreground">{item.pairing_suggestion}</p></div>}
                          {item.upsell_text && <button type="button" onClick={() => { void trackItem(item, "upsell_click"); toast.success("Upsell registrado no analytics"); }} className="rounded-xl border bg-primary/5 p-3 text-left text-sm transition-colors hover:bg-primary/10"><p className="mb-1 flex items-center gap-2 font-medium text-primary"><ExternalLink className="h-4 w-4" />Sugestão da casa</p><p className="text-muted-foreground">{item.upsell_text}</p></button>}
                        </div>}

                        <div className="mt-4">
                          <Button variant="outline" size="sm" className="gap-2" onClick={() => void trackItem(item, "item_click")}>Ver interesse</Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      </section>
    </main>
  );
};

export default DigitalMenuPublic;
