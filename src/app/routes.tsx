import { createElement } from "react";
import { createBrowserRouter } from "react-router";
import { ProtectedRoute } from "@/app/auth/ProtectedRoute";
import { AppShell } from "@/components/layout/AppShell";
import { LoginPage } from "@/modules/auth/LoginPage";
import { DashboardPage } from "@/modules/dashboard/DashboardPage";
import { ListingIntakePage } from "@/modules/listings/ListingIntakePage";
import { ContentStudioPage } from "@/modules/content/ContentStudioPage";
import { PlaceholderPage } from "@/components/PlaceholderPage";

const placeholder = (title: string, description: string) =>
  createElement(PlaceholderPage, { title, description });

export const router = createBrowserRouter([
  { path: "/login", element: createElement(LoginPage) },
  {
    element: createElement(ProtectedRoute),
    children: [
      {
        element: createElement(AppShell),
        children: [
          { path: "/", element: createElement(DashboardPage) },
          { path: "/pages", element: placeholder("Page Management", "Connect and manage Facebook Pages. Planned milestone.") },
          { path: "/library", element: placeholder("Content Library", "Reusable content repository. Planned milestone.") },
          { path: "/imports", element: createElement(ListingIntakePage) },
          { path: "/studio", element: createElement(ContentStudioPage) },
          { path: "/publishing", element: placeholder("Publishing", "Draft approval and publishing. Planned milestone.") },
          { path: "/analytics", element: placeholder("Analytics", "Publication performance reporting. Planned milestone.") },
          { path: "/jobs", element: placeholder("Job Monitor", "Background job operations. Planned milestone.") },
          { path: "/settings", element: placeholder("Settings", "Integrations and diagnostics. Planned milestone.") },
          { path: "*", element: placeholder("Not found", "This route does not exist.") },
        ],
      },
    ],
  },
]);
