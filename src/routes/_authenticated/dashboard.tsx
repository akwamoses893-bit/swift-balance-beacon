import { createFileRoute } from "@tanstack/react-router";
import { useSession } from "@/lib/session";
import { ClientDashboard } from "@/components/ClientDashboard";
import { AdminDashboard } from "@/components/AdminDashboard";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — Swift Flow" },
      { name: "description", content: "Your Swift Flow balance, recent activity and quick actions." },
      { property: "og:title", content: "Dashboard — Swift Flow" },
      { property: "og:description", content: "Track your balance and payouts in real time." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { isAdmin } = useSession();
  return isAdmin ? <AdminDashboard /> : <ClientDashboard />;
}
