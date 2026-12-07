import ContractorSidebar from "@/components/layout/ContractorSidebar";

export const metadata = { robots: { index: false, follow: false } };

export default function ContractorLayout({ children }: { children: React.ReactNode }) {
  return (
    <ContractorSidebar>
      {children}
    </ContractorSidebar>
  );
}
