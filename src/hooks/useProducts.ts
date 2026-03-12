import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  price_cents: number;
  currency: string;
  billing_interval: string;
  is_active: boolean;
  is_default: boolean;
  stripe_product_id: string | null;
  stripe_price_id: string | null;
  metadata: Record<string, any>;
  sort_order: number;
}

export const useProducts = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    const { data, error } = await (supabase.from("products" as any).select("*").eq("is_active", true).order("sort_order") as any);
    if (!error && data) setProducts(data);
    setLoading(false);
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const getBySlug = useCallback((slug: string) => products.find(p => p.slug === slug) ?? null, [products]);
  const getDefault = useCallback(() => products.find(p => p.is_default) ?? null, [products]);
  const getStripePriceId = useCallback((slug: string) => getBySlug(slug)?.stripe_price_id ?? null, [getBySlug]);
  const getStripeProductId = useCallback((slug: string) => getBySlug(slug)?.stripe_product_id ?? null, [getBySlug]);

  return { products, loading, getBySlug, getDefault, getStripePriceId, getStripeProductId, refetch: fetchProducts };
};
