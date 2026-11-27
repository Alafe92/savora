"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import {
  BarChart3,
  CalendarCheck,
  ChefHat,
  LogOut,
  MapPin,
  Mic,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UtensilsCrossed,
} from "lucide-react";
import { cn, formatNaira } from "@/lib/utils";
import { DEFAULT_DISH_IMAGE_URL } from "@/lib/validators/admin-menu";
import type { StoreCategory, StoreDeliveryZone, StoreMenuItem } from "@/types/storefront";
import { DishEditorDialog } from "@/components/admin/dish-editor-dialog";
import {
  DishImageField,
  buildDishPayload,
  extractDishSizePrices,
} from "@/components/admin/dish-form-shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface AdminKpis {
  todayRevenueKobo: number;
  totalRevenueKobo: number;
  todayOrderCount: number;
  totalOrderCount: number;
  voiceOrderCount: number;
  voiceCallCount: number;
  voiceConversionRatePct: number;
  avgVoiceOrderValueKobo: number;
  activeReservations: number;
  outOfStockCount: number;
}

interface VoiceLogRecord {
  id: string;
  sessionId: string;
  provider: string;
  durationSecs: number;
  transcriptJson: unknown;
  toolCallsJson: unknown;
  outcome: string;
  convertedOrder: {
    orderCode: string;
    totalKobo: number;
    status: string;
  } | null;
  createdAt: string;
}

interface ReservationRecord {
  id: string;
  reservationCode: string;
  customerName: string;
  customerPhone: string;
  partySize: number;
  dateTime: string;
  seatingPreference: string;
  specialOccasion: string | null;
  status: string;
  bookedVia: string;
}

interface AdminDashboardProps {
  userName: string;
}

export function AdminDashboard({ userName }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<
    "menu" | "zones" | "voice" | "reservations"
  >("menu");

  const [kpis, setKpis] = useState<AdminKpis | null>(null);
  const [categories, setCategories] = useState<StoreCategory[]>([]);
  const [menuItems, setMenuItems] = useState<StoreMenuItem[]>([]);
  const [zones, setZones] = useState<StoreDeliveryZone[]>([]);
  const [voiceLogs, setVoiceLogs] = useState<VoiceLogRecord[]>([]);
  const [voiceFilter, setVoiceFilter] = useState("ALL");
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null);
  const [reservations, setReservations] = useState<ReservationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  // Create & Edit dish form state
  const [newDishName, setNewDishName] = useState("");
  const [newDishCategoryId, setNewDishCategoryId] = useState("");
  const [newDishImageUrl, setNewDishImageUrl] = useState(DEFAULT_DISH_IMAGE_URL);
  const [newDishSmallNaira, setNewDishSmallNaira] = useState("5500");
  const [newDishMediumNaira, setNewDishMediumNaira] = useState("");
  const [newDishLargeNaira, setNewDishLargeNaira] = useState("");
  const [newDishSpice, setNewDishSpice] = useState<"NONE" | "MILD" | "MEDIUM" | "HOT">("MEDIUM");
  const [newDishPrepMins, setNewDishPrepMins] = useState("25");
  const [newDishDesc, setNewDishDesc] = useState("");
  const [newDishTags, setNewDishTags] = useState("");
  const [newDishAliases, setNewDishAliases] = useState("");
  const [newDishFeatured, setNewDishFeatured] = useState(false);
  const [creatingDish, setCreatingDish] = useState(false);
  const [menuError, setMenuError] = useState<string | null>(null);
  const [editingDish, setEditingDish] = useState<StoreMenuItem | null>(null);

  // Create zone form state
  const [newZoneName, setNewZoneName] = useState("");
  const [newZoneFeeNaira, setNewZoneFeeNaira] = useState("2500");
  const [newZoneMins, setNewZoneMins] = useState("35");

  const loadAll = useCallback(async () => {
    setLoading(true);
    setDbError(null);
    try {
      const [kpiRes, menuRes, zoneRes, voiceRes, resRes] = await Promise.all([
        fetch("/api/admin/analytics"),
        fetch("/api/admin/menu"),
        fetch("/api/admin/delivery-zones"),
        fetch(`/api/admin/voice-logs?outcome=${encodeURIComponent(voiceFilter)}`),
        fetch("/api/admin/reservations"),
      ]);

      const [kpiData, menuData, zoneData, voiceData, resData] = await Promise.all([
        kpiRes.json() as Promise<{ ok: boolean; kpis?: AdminKpis; error?: string }>,
        menuRes.json() as Promise<{
          ok: boolean;
          categories?: StoreCategory[];
          items?: StoreMenuItem[];
        }>,
        zoneRes.json() as Promise<{ ok: boolean; zones?: StoreDeliveryZone[] }>,
        voiceRes.json() as Promise<{ ok: boolean; logs?: VoiceLogRecord[] }>,
        resRes.json() as Promise<{ ok: boolean; reservations?: ReservationRecord[] }>,
      ]);

      if (!kpiData.ok) {
        setDbError(kpiData.error ?? "Database unavailable. Run prisma db push & seed.");
      }

      if (kpiData.kpis) setKpis(kpiData.kpis);
      if (menuData.categories) {
        setCategories(menuData.categories);
        if (!newDishCategoryId && menuData.categories[0]) {
          setNewDishCategoryId(menuData.categories[0].id);
        }
      }
      if (menuData.items) setMenuItems(menuData.items);
      if (zoneData.zones) setZones(zoneData.zones);
      if (voiceData.logs) setVoiceLogs(voiceData.logs);
      if (resData.reservations) setReservations(resData.reservations);
    } catch {
      setDbError("Failed to connect to Admin APIs.");
    } finally {
      setLoading(false);
    }
  }, [newDishCategoryId, voiceFilter]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const toggleDish86 = async (dish: StoreMenuItem) => {
    const nextAvailable = !dish.isAvailable;
    setMenuItems((prev) =>
      prev.map((d) =>
        d.id === dish.id ? { ...d, isAvailable: nextAvailable } : d
      )
    );
    await fetch(`/api/admin/menu/${dish.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isAvailable: nextAvailable }),
    });
  };

  const handleCreateDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDishCategoryId) return;
    setCreatingDish(true);
    setMenuError(null);
    try {
      const payload = buildDishPayload({
        categoryId: newDishCategoryId,
        name: newDishName,
        description: newDishDesc,
        imageUrl: newDishImageUrl,
        smallNaira: newDishSmallNaira,
        mediumNaira: newDishMediumNaira,
        largeNaira: newDishLargeNaira,
        spiceLevel: newDishSpice,
        prepTimeMins: newDishPrepMins,
        dietaryTagsText: newDishTags,
        aliasesText: newDishAliases,
        isFeatured: newDishFeatured,
        isAvailable: true,
      });

      const res = await fetch("/api/admin/menu", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        issues?: Array<{ message: string }>;
      };

      if (!res.ok || !data.ok) {
        setMenuError(data.issues?.[0]?.message ?? data.error ?? "Failed to create dish.");
        return;
      }

      setNewDishName("");
      setNewDishDesc("");
      setNewDishMediumNaira("");
      setNewDishLargeNaira("");
      setNewDishTags("");
      setNewDishAliases("");
      setNewDishFeatured(false);
      setNewDishImageUrl(DEFAULT_DISH_IMAGE_URL);
      await loadAll();
    } finally {
      setCreatingDish(false);
    }
  };

  const handleDeleteDish = async (id: string) => {
    setMenuError(null);
    const res = await fetch(`/api/admin/menu/${id}`, { method: "DELETE" });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      setMenuError(data.error ?? "Could not delete dish.");
      return;
    }
    setMenuItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleUpdateZone = async (
    zone: StoreDeliveryZone,
    patch: Partial<{ deliveryFeeKobo: number; estimatedMins: number; isActive: boolean }>
  ) => {
    setZones((prev) =>
      prev.map((z) => (z.id === zone.id ? { ...z, ...patch } : z))
    );
    await fetch(`/api/admin/delivery-zones/${zone.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    });
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/admin/delivery-zones", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        state: "Lagos",
        zoneName: newZoneName,
        deliveryFeeKobo: Math.round(Number(newZoneFeeNaira || 0) * 100),
        estimatedMins: Number(newZoneMins || 35),
      }),
    });
    if (res.ok) {
      setNewZoneName("");
      await loadAll();
    }
  };

  const handleReservationStatus = async (id: string, status: string) => {
    setReservations((prev) =>
      prev.map((r) => (r.id === id ? { ...r, status } : r))
    );
    await fetch("/api/admin/reservations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
  };

  const selectedLog = voiceLogs.find((l) => l.id === selectedLogId) ?? voiceLogs[0] ?? null;

  return (
    <div className="min-h-screen bg-brand-cream text-brand-charcoal">
      {/* Header */}
      <header className="border-b border-border bg-brand-emerald text-brand-cream">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-gold font-display text-base font-bold text-white">
              SV
            </span>
            <div>
              <h1 className="font-display text-xl font-semibold text-white">
                Savora Operations &amp; Voice AI Console
              </h1>
              <p className="text-xs text-white/70">
                Signed in as {userName} · Lekki Phase 1 Flagship
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => void loadAll()}
              className="rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              Refresh
            </Button>
            <Button
              asChild
              size="sm"
              variant="gold"
              className="rounded-full"
            >
              <Link href="/kitchen">
                <ChefHat className="h-3.5 w-3.5" />
                Kitchen Board
              </Link>
            </Button>
            <Button
              asChild
              size="sm"
              variant="outline"
              className="rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20"
            >
              <Link href="/">Storefront</Link>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={async () => {
                await signOut({ redirect: false });
                window.location.assign("/");
              }}
              className="rounded-full border-white/25 bg-white/10 text-white hover:bg-white/20"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        {dbError && (
          <div className="rounded-2xl border border-brand-gold/40 bg-brand-gold/10 p-4 text-sm text-brand-emerald">
            {dbError}
          </div>
        )}

        {/* KPI Cards */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-sans text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Today&apos;s Revenue
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-2xl font-bold text-brand-emerald">
                {formatNaira(kpis?.todayRevenueKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                All-time: {formatNaira(kpis?.totalRevenueKobo ?? 0)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-sans text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Total Orders
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-2xl font-bold text-brand-emerald">
                {kpis?.totalOrderCount ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Today: {kpis?.todayOrderCount ?? 0} · Voice: {kpis?.voiceOrderCount ?? 0}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-sans text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Voice AI Conversion
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-2xl font-bold text-brand-gold">
                {kpis?.voiceConversionRatePct ?? 0}%
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Across {kpis?.voiceCallCount ?? 0} logged sessions
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-sans text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Avg. Voice Order
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-2xl font-bold text-brand-emerald">
                {formatNaira(kpis?.avgVoiceOrderValueKobo ?? 0)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                86&apos;d dishes: {kpis?.outOfStockCount ?? 0}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="font-sans text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Active Reservations
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="font-mono text-2xl font-bold text-brand-emerald">
                {kpis?.activeReservations ?? 0}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Upcoming Lekki seatings
              </p>
            </CardContent>
          </Card>
        </section>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-border pb-4">
          {[
            { id: "menu", label: "Menu & 86 Inventory", icon: UtensilsCrossed },
            { id: "zones", label: "Lagos Delivery Zones", icon: MapPin },
            { id: "voice", label: "Voice Call Inspector", icon: Mic },
            { id: "reservations", label: "Table Reservations", icon: CalendarCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() =>
                  setActiveTab(
                    tab.id as "menu" | "zones" | "voice" | "reservations"
                  )
                }
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                  activeTab === tab.id
                    ? "bg-brand-emerald text-brand-cream"
                    : "border border-border bg-card text-brand-charcoal hover:bg-secondary"
                )}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Menu & 86 Inventory */}
        {activeTab === "menu" && (
          <div className="grid gap-8 lg:grid-cols-12">
            <Card className="lg:col-span-4 h-fit">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg text-brand-emerald">
                  <Plus className="h-4 w-4 text-brand-gold" />
                  Add Menu Dish
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateDish} className="space-y-3">
                  <DishImageField
                    idPrefix="new-dish"
                    imageUrl={newDishImageUrl}
                    onChange={setNewDishImageUrl}
                    onError={setMenuError}
                  />

                  <div className="space-y-1">
                    <Label htmlFor="dish-name">Dish / Drink Name</Label>
                    <Input
                      id="dish-name"
                      required
                      value={newDishName}
                      onChange={(e) => setNewDishName(e.target.value)}
                      placeholder="Smoky Catfish Pepper Soup"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="dish-cat">Category</Label>
                    <select
                      id="dish-cat"
                      value={newDishCategoryId}
                      onChange={(e) => setNewDishCategoryId(e.target.value)}
                      className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
                    >
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="rounded-xl border border-border bg-secondary/40 p-3 space-y-2">
                    <p className="text-xs font-semibold text-brand-emerald">
                      Size Prices (₦ NGN)
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="space-y-1">
                        <Label htmlFor="dish-price-small" className="text-[11px]">
                          Small / Base *
                        </Label>
                        <Input
                          id="dish-price-small"
                          type="number"
                          min={100}
                          required
                          value={newDishSmallNaira}
                          onChange={(e) => setNewDishSmallNaira(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="dish-price-medium" className="text-[11px]">
                          Medium (opt.)
                        </Label>
                        <Input
                          id="dish-price-medium"
                          type="number"
                          min={100}
                          placeholder="—"
                          value={newDishMediumNaira}
                          onChange={(e) => setNewDishMediumNaira(e.target.value)}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="dish-price-large" className="text-[11px]">
                          Large (opt.)
                        </Label>
                        <Input
                          id="dish-price-large"
                          type="number"
                          min={100}
                          placeholder="—"
                          value={newDishLargeNaira}
                          onChange={(e) => setNewDishLargeNaira(e.target.value)}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="dish-spice">Spice Level</Label>
                      <select
                        id="dish-spice"
                        value={newDishSpice}
                        onChange={(e) =>
                          setNewDishSpice(
                            e.target.value as "NONE" | "MILD" | "MEDIUM" | "HOT"
                          )
                        }
                        className="h-10 w-full rounded-lg border border-input bg-card px-3 text-sm"
                      >
                        <option value="NONE">None</option>
                        <option value="MILD">Mild</option>
                        <option value="MEDIUM">Medium</option>
                        <option value="HOT">Hot</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="dish-prep">Prep Mins</Label>
                      <Input
                        id="dish-prep"
                        type="number"
                        min={1}
                        max={180}
                        required
                        value={newDishPrepMins}
                        onChange={(e) => setNewDishPrepMins(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="dish-desc">Description</Label>
                    <Input
                      id="dish-desc"
                      required
                      value={newDishDesc}
                      onChange={(e) => setNewDishDesc(e.target.value)}
                      placeholder="Fresh point-and-kill catfish simmered with uziza & ehuru."
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label htmlFor="dish-tags" className="text-xs">
                        Dietary Tags
                      </Label>
                      <Input
                        id="dish-tags"
                        value={newDishTags}
                        onChange={(e) => setNewDishTags(e.target.value)}
                        placeholder="halal, signature"
                        className="h-9 text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="dish-aliases" className="text-xs">
                        Voice Aliases
                      </Label>
                      <Input
                        id="dish-aliases"
                        value={newDishAliases}
                        onChange={(e) => setNewDishAliases(e.target.value)}
                        placeholder="catfish, pepper soup"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Switch
                      id="dish-featured"
                      checked={newDishFeatured}
                      onCheckedChange={setNewDishFeatured}
                    />
                    <Label htmlFor="dish-featured" className="text-xs font-medium">
                      Mark as Signature / Featured dish
                    </Label>
                  </div>
                  {menuError && (
                    <p className="rounded-lg bg-destructive/10 px-3 py-2 text-xs font-medium text-destructive">
                      {menuError}
                    </p>
                  )}
                  <Button
                    type="submit"
                    variant="gold"
                    disabled={creatingDish}
                    className="w-full rounded-full"
                  >
                    {creatingDish ? "Saving..." : "Add to Live Menu"}
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-8">
              <CardHeader>
                <CardTitle className="flex items-center justify-between text-lg text-brand-emerald">
                  <span>Live Menu &amp; 86 Stock Switches ({menuItems.length})</span>
                  <span className="font-sans text-xs font-normal text-muted-foreground">
                    Edit images, prices, or toggle stock live
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {menuItems.map((dish) => {
                  const sizes = extractDishSizePrices(dish);
                  return (
                    <div
                      key={dish.id}
                      className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={dish.imageUrl}
                          alt={dish.name}
                          className="h-12 w-12 shrink-0 rounded-xl border border-border object-cover bg-secondary"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold text-brand-emerald">
                              {dish.name}
                            </p>
                            <Badge variant={dish.isAvailable ? "success" : "destructive"}>
                              {dish.isAvailable ? "In Stock" : "86'd"}
                            </Badge>
                            {dish.isFeatured && (
                              <Badge variant="gold">Featured</Badge>
                            )}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {dish.category.name} · {dish.prepTimeMins}m ·{" "}
                            <span className="font-mono">
                              {sizes.mediumNaira || sizes.largeNaira
                                ? [
                                    `S ₦${Number(sizes.smallNaira).toLocaleString("en-NG")}`,
                                    sizes.mediumNaira
                                      ? `M ₦${Number(sizes.mediumNaira).toLocaleString("en-NG")}`
                                      : null,
                                    sizes.largeNaira
                                      ? `L ₦${Number(sizes.largeNaira).toLocaleString("en-NG")}`
                                      : null,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")
                                : formatNaira(dish.basePriceKobo)}
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setEditingDish(dish)}
                          className="h-8 rounded-full px-3 text-xs"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>

                        <div className="flex items-center gap-2">
                          <Switch
                            checked={dish.isAvailable}
                            onCheckedChange={() => void toggleDish86(dish)}
                            aria-label={`Toggle availability for ${dish.name}`}
                          />
                          <span className="text-xs font-medium">
                            {dish.isAvailable ? "Available" : "Out of Stock"}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleDeleteDish(dish.id)}
                          aria-label={`Delete ${dish.name}`}
                          className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        )}

        <DishEditorDialog
          dish={editingDish}
          categories={categories}
          onClose={() => setEditingDish(null)}
          onSaved={(updatedItem) => {
            setMenuItems((prev) =>
              prev.map((d) => (d.id === updatedItem.id ? updatedItem : d))
            );
          }}
        />

        {/* Tab 2: Delivery Zones */}
        {activeTab === "zones" && (
          <div className="grid gap-8 lg:grid-cols-12">
            <Card className="lg:col-span-4 h-fit">
              <CardHeader>
                <CardTitle className="text-lg text-brand-emerald">
                  Add Lagos Zone
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateZone} className="space-y-3">
                  <div className="space-y-1">
                    <Label htmlFor="zone-name">Zone Name</Label>
                    <Input
                      id="zone-name"
                      required
                      value={newZoneName}
                      onChange={(e) => setNewZoneName(e.target.value)}
                      placeholder="Maryland / Anthony"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="zone-fee">Fee (₦)</Label>
                      <Input
                        id="zone-fee"
                        type="number"
                        min={0}
                        required
                        value={newZoneFeeNaira}
                        onChange={(e) => setNewZoneFeeNaira(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="zone-eta">ETA (mins)</Label>
                      <Input
                        id="zone-eta"
                        type="number"
                        min={5}
                        required
                        value={newZoneMins}
                        onChange={(e) => setNewZoneMins(e.target.value)}
                      />
                    </div>
                  </div>
                  <Button type="submit" variant="gold" className="w-full rounded-full">
                    Add Delivery Zone
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-8">
              <CardHeader>
                <CardTitle className="text-lg text-brand-emerald">
                  Lagos Delivery Zones ({zones.length})
                </CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {zones.map((zone) => (
                  <div
                    key={zone.id}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                  >
                    <div>
                      <p className="font-semibold text-brand-emerald">
                        {zone.zoneName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {zone.state} · Est. {zone.estimatedMins} mins
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">₦</span>
                        <Input
                          type="number"
                          className="h-8 w-24 font-mono text-xs"
                          defaultValue={Math.round(zone.deliveryFeeKobo / 100)}
                          onBlur={(e) => {
                            const naira = Number(e.target.value);
                            if (Number.isFinite(naira) && naira >= 0) {
                              void handleUpdateZone(zone, {
                                deliveryFeeKobo: Math.round(naira * 100),
                              });
                            }
                          }}
                        />
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          className="h-8 w-16 font-mono text-xs"
                          defaultValue={zone.estimatedMins}
                          onBlur={(e) => {
                            const mins = Number(e.target.value);
                            if (Number.isFinite(mins) && mins >= 5) {
                              void handleUpdateZone(zone, { estimatedMins: mins });
                            }
                          }}
                        />
                        <span className="text-xs text-muted-foreground">min</span>
                      </div>

                      <Switch
                        checked={zone.isActive}
                        onCheckedChange={(checked) =>
                          void handleUpdateZone(zone, { isActive: checked })
                        }
                        aria-label={`Toggle ${zone.zoneName}`}
                      />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        )}

        {/* Tab 3: Voice Call Inspector */}
        {activeTab === "voice" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-brand-emerald">
                <BarChart3 className="h-5 w-5 text-brand-gold" />
                Voice Call Transcripts &amp; Tool Inspector
              </h2>
              <select
                value={voiceFilter}
                onChange={(e) => setVoiceFilter(e.target.value)}
                aria-label="Filter voice call outcome"
                className="h-9 rounded-lg border border-input bg-card px-3 text-xs font-semibold"
              >
                <option value="ALL">All Outcomes</option>
                <option value="ORDER_PLACED">Order Placed</option>
                <option value="RESERVATION_BOOKED">Reservation Booked</option>
                <option value="INQUIRY_ONLY">Inquiry Only</option>
                <option value="ABANDONED">Abandoned</option>
              </select>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-5">
                <CardContent className="divide-y divide-border p-4">
                  {voiceLogs.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                      No voice call logs recorded yet.
                    </p>
                  ) : (
                    voiceLogs.map((log) => (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => setSelectedLogId(log.id)}
                        className={cn(
                          "w-full rounded-xl p-3.5 text-left transition-colors",
                          selectedLog?.id === log.id
                            ? "bg-brand-emerald/5 ring-1 ring-brand-emerald"
                            : "hover:bg-secondary/60"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Badge variant="gold">{log.provider}</Badge>
                          <Badge
                            variant={
                              log.outcome === "ORDER_PLACED" ? "success" : "secondary"
                            }
                          >
                            {log.outcome}
                          </Badge>
                        </div>
                        <p className="mt-2 font-mono text-xs text-muted-foreground">
                          {log.sessionId} · {log.durationSecs}s
                        </p>
                        {log.convertedOrder && (
                          <p className="mt-1 text-xs font-semibold text-brand-emerald">
                            Order {log.convertedOrder.orderCode} (
                            {formatNaira(log.convertedOrder.totalKobo)})
                          </p>
                        )}
                      </button>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle className="text-lg text-brand-emerald">
                    {selectedLog
                      ? `Transcript · ${selectedLog.sessionId}`
                      : "Select a call log"}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {selectedLog && (
                    <>
                      <div className="space-y-2 rounded-2xl bg-secondary/40 p-4">
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Conversation Turns
                        </p>
                        <div className="space-y-2">
                          {(Array.isArray(selectedLog.transcriptJson)
                            ? (selectedLog.transcriptJson as Array<{
                                role?: string;
                                text?: string;
                              }>)
                            : []
                          ).map((turn, i) => (
                            <div
                              key={i}
                              className={cn(
                                "rounded-xl px-3 py-2 text-xs",
                                turn.role === "user"
                                  ? "bg-brand-gold/15 text-brand-charcoal"
                                  : "bg-card text-brand-emerald"
                              )}
                            >
                              <span className="font-mono font-bold uppercase">
                                {turn.role ?? "msg"}:{" "}
                              </span>
                              {turn.text ?? ""}
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 rounded-2xl border border-border p-4">
                        <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Tool Calls Executed
                        </p>
                        <pre className="overflow-x-auto font-mono text-xs text-brand-charcoal">
                          {JSON.stringify(selectedLog.toolCallsJson, null, 2)}
                        </pre>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* Tab 4: Table Reservations */}
        {activeTab === "reservations" && (
          <Card>
            <CardHeader>
              <CardTitle className="text-lg text-brand-emerald">
                Table Reservations ({reservations.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {reservations.map((res) => (
                <div
                  key={res.id}
                  className="flex flex-wrap items-center justify-between gap-4 py-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-brand-emerald">
                        {res.reservationCode}
                      </span>
                      <Badge variant={res.bookedVia === "VOICE_AI" ? "gold" : "secondary"}>
                        {res.bookedVia}
                      </Badge>
                    </div>
                    <p className="mt-1 text-sm font-medium">
                      {res.customerName} ({res.partySize} guests) · {res.customerPhone}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(res.dateTime).toLocaleString("en-NG")} ·{" "}
                      {res.seatingPreference}
                      {res.specialOccasion ? ` · ${res.specialOccasion}` : ""}
                    </p>
                  </div>

                  <select
                    value={res.status}
                    onChange={(e) =>
                      void handleReservationStatus(res.id, e.target.value)
                    }
                    aria-label={`Reservation status for ${res.reservationCode}`}
                    className="h-9 rounded-lg border border-input bg-card px-3 text-xs font-semibold"
                  >
                    <option value="PENDING">PENDING</option>
                    <option value="CONFIRMED">CONFIRMED</option>
                    <option value="SEATED">SEATED</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
