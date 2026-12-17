import { Navigate, Outlet } from "react-router";
import { useAuth } from "./AuthContext";
import { Loading } from "@/components/Loading";

export function ProtectedRoute() {
  const { session, loading } = useAuth();
  if (loading) return <Loading />;
  if (!session) return <Navigate to="/login" replace />;
  return <Outlet />;
}
