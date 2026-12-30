import { DashboardHeader } from '../../components/ui/layout/dashboard-header';
import { Sidebar } from '@/components/ui/layout/Sidebar';
import { SessionExpiredRedirect } from '@/components/ui/layout/session-expired-redirect';

export default function DashboardLayout({
  children,
  modal,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen">
      <SessionExpiredRedirect />
      <Sidebar />

      <div className="flex flex-1 flex-col">
        <DashboardHeader />

        <main className="flex-1">
          {children}
          {modal}
        </main>
      </div>
    </div>
  );
}
