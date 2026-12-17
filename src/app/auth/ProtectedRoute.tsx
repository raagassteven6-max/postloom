import { Navigate, Outlet } from "react-router";
import { useAuth } from "./AuthContext";
import { resolveAccess } from "@/modules/auth/access";
import { Loading } from "@/components/Loading";

export function ProtectedRoute() {
  const { session, loading, ownerStatus } = useAuth();
  const decision = resolveAccess(loading ? "loading" : session ? "signed_in" : "signed_out", ownerStatus);

  if (decision === "loading") return <Loading label="Verifying your Postloom account…" />;
  if (decision === "signed_out") return <Navigate to="/login" replace />;
  if (decision === "not_owner") return (
    <div className="auth-screen"><div className="auth-card">
      <h1>Account not authorized</h1>
      <p className="sub">This account is not the registered Postloom owner.</p>
    </div></div>
  );
  if (decision === "owner_check_failed") return (
    <div className="auth-screen"><div className="auth-card">
      <h1>Could not verify your account</h1>
      <p className="sub">Postloom could not confirm owner access. Check the database migration and connection, then try again.</p>
    </div></div>
  );
  return <Outlet />;
}
