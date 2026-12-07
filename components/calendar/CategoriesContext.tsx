"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { resolveCategory, type CategoryView } from "@/lib/categories";
import type { Category } from "@/lib/types";

interface Ctx {
  categories: Category[];
  loaded: boolean;
  reload: () => Promise<void>;
  /** Ambil tampilan kategori berdasarkan id (fallback: "Tanpa kategori") */
  view: (id: string | null | undefined) => CategoryView;
}

const CategoriesCtx = createContext<Ctx | null>(null);

export function CategoriesProvider({ ownerId, children }: { ownerId: string; children: React.ReactNode }) {
  const supabase = useMemo(() => createClient(), []);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loaded, setLoaded] = useState(false);

  const reload = useCallback(async () => {
    const { data } = await supabase
      .from("categories")
      .select("*")
      .eq("user_id", ownerId)
      .order("position")
      .order("created_at");
    setCategories((data ?? []) as Category[]);
    setLoaded(true);
  }, [supabase, ownerId]);

  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo<Ctx>(() => {
    const byId = new Map(categories.map((c) => [c.id, c]));
    return {
      categories,
      loaded,
      reload,
      view: (id) => resolveCategory(id ? byId.get(id) : null),
    };
  }, [categories, loaded, reload]);

  return <CategoriesCtx.Provider value={value}>{children}</CategoriesCtx.Provider>;
}

export function useCategories() {
  const ctx = useContext(CategoriesCtx);
  if (!ctx) throw new Error("useCategories harus dipakai di dalam <CategoriesProvider>");
  return ctx;
}
