// Postloom frontend entry point. Production hosting: Cloudflare Pages.
import React from "react";
import ReactDOM from "react-dom/client";
import { RouterProvider } from "react-router";
import { AuthProvider } from "@/app/auth/AuthContext";
import { ErrorBoundary } from "@/app/ErrorBoundary";
import { router } from "@/app/routes";
import "@/index.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </ErrorBoundary>
  </React.StrictMode>,
);
