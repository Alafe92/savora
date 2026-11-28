-- Lock down Supabase PostgREST direct API access on all public Prisma tables
-- Server-side Prisma (postgres / service role) bypasses RLS cleanly.
ALTER TABLE "Category" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "MenuItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ModifierGroup" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ModifierOption" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "DeliveryZone" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Order" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "OrderItem" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "TableReservation" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "VoiceCallLog" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "User" ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE
  "Category",
  "MenuItem",
  "ModifierGroup",
  "ModifierOption",
  "DeliveryZone",
  "Order",
  "OrderItem",
  "TableReservation",
  "VoiceCallLog",
  "User"
FROM anon, authenticated;
