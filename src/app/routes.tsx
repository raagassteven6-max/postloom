import { createBrowserRouter } from "react-router";
import { ProtectedRoute } from "@/app/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { LoginPage } from "@/modules/auth/LoginPage";
import { DashboardPage } from "@/modules/dashboard/DashboardPage";
import { PlaceholderPage } from "@/components/PlaceholderPage";

export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [{
      element: <AppShell />,
      children: [
        { path: "/", element: <DashboardPage /> },
        { path: "/pages", element: <PlaceholderPage title="Page Management" description="Connect and manage Facebook Pages. Planned milestone." /> },
        { path: "/library", element: <PlaceholderPage title="Content Library" description="Reusable content repository. Planned milestone." /> },
        { path: "/imports", element: <PlaceholderPage title="Listing Intake", description="Property listing and source-post intake. Planned milestone." /> },
        { path: "/studio", element: <PlaceholderPage title="Content Studio" description="AI-assisted drafting with human approval. Planned milestone." /> },
        { path: "/publishing", element: <PlaceholderPage title="Publishing" description="Draft approval and publishing. Planned milestone." /> },
        { path: "/analytics", element: <PlaceholderPage title="Analytics" description="Publication performance reporting. Planned milestone." /> },
        { path: "/jobs", element: <PlaceholderPage title="Job Monitor" description="Background job operations. Planned milestone." /> },
        { path: "/settings", element: <PlaceholderPage title="Settings" description="Integrations and diagnostics. Planned milestone." /> },
        { path: "*", element: <PlaceholderPage title="Not found" description="This route does not exist." /> },
      ],
    }],
  },
]);
