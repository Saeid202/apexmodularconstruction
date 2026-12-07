import ShippingAgentSidebar from "@/components/layout/ShippingAgentSidebar";

export const metadata = { robots: { index: false, follow: false } };

export default function ShippingAgentLayout({ children }: { children: React.ReactNode }) {
  return <ShippingAgentSidebar>{children}</ShippingAgentSidebar>;
}
