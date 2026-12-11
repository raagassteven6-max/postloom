import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { Loading } from "@/components/Loading";

/** Guards every application route behind a valid Supabase session. */
export function ProtectedRoute() {
  const { session, loading } = useAuth();
  if (loading) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
  return <Outlet />;
}
