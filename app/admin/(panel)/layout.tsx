import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { exigirAdminPagina } from "@/lib/admin/exigir";

export default async function AdminPanelLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // O proxy.ts ja barra, mas nao pode ser a unica trava (ver lib/admin/exigir).
  await exigirAdminPagina();

  return (
    <div className="flex min-h-[calc(100vh-var(--rp-header-height))]">
      <AdminSidebar />
      <div className="min-w-0 flex-1 overflow-auto bg-rp-bg p-6">{children}</div>
    </div>
  );
}
