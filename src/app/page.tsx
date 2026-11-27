import { loadStorefrontBootstrapData } from "@/lib/data/storefront-data";
import { CartDrawer } from "@/components/storefront/cart-drawer";
import { CheckoutModal } from "@/components/storefront/checkout-modal";
import { StorefrontFooter } from "@/components/storefront/footer";
import { HeroSection } from "@/components/storefront/hero-section";
import { MenuSection } from "@/components/storefront/menu-section";
import { ModifierModal } from "@/components/storefront/modifier-modal";
import { StorefrontNavbar } from "@/components/storefront/navbar";
import { StoryAndVisitSection } from "@/components/storefront/story-and-visit";
import { ConciergeStudio } from "@/components/voice/concierge-studio";
import { FloatingVoiceWidget } from "@/components/voice/floating-voice-widget";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { categories, items, deliveryZones } = await loadStorefrontBootstrapData();

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream text-brand-charcoal">
      <StorefrontNavbar />

      <main id="main-content" className="flex-1">
        <HeroSection />
        <MenuSection categories={categories} items={items} />
        <ConciergeStudio />
        <StoryAndVisitSection />
      </main>

      <StorefrontFooter />

      <ModifierModal />
      <CartDrawer />
      <CheckoutModal deliveryZones={deliveryZones} />
      <FloatingVoiceWidget />
    </div>
  );
}
