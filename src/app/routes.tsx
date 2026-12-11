import { createBrowserRouter } from "react-router-dom";
import { ProtectedRoute } from "@/app/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { LoginPage } from "@/modules/auth/LoginPage";
import { DashboardPage } from "@/modules/dashboard/DashboardPage";
import { PlaceholderPage } from "@/components/PlaceholderPage";

/**
 * Routing foundation.
 * Every route under AppShell is protected. Module routes are
 * placeholders until their milestone is implemented.
 */
export const router = createBrowserRouter([
  { path: "/login", element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: "/", element: <DashboardPage /> },
          { path: "/pages", element: <PlaceholderPage title="Page Management" description="Connect and manage Facebook Pages. Milestone 2." /> },
          { path: "/library", element: <PlaceholderPage title="Content Library" description="Universal reusable content repository. Milestone 3." /> },
          { path: "/imports", element: <PlaceholderPage title="Import Engine" description="Facebook content import with assisted/manual fallback. Milestone 4." /> },
          { path: "/studio", element: <PlaceholderPage title="Content Studio" description="AI-assisted generation with human approval. Milestone 5." /> },
          { path: "/publishing", element: <PlaceholderPage title="Publishing" description="Drafts, approvals, scheduling, retries. Milestone 6." /> },
          { path: "/analytics", element: <PlaceholderPage title="Analytics" description="Page and post analytics, calculated metrics, intelligence. Milestone 7." /> },
          { path: "/jobs", element: <PlaceholderPage title="Job Monitor" description="Unified operational view of background jobs. Milestone 8." /> },
          { path: "/settings", element: <PlaceholderPage title="Settings" description="Integrations, tokens, exports, diagnostics. Milestone 8." /> },
          { path: "*", element: <PlaceholderPage title="Not found" description="This route does not exist." /> },
        ],
      },
    ],
  },
]);
