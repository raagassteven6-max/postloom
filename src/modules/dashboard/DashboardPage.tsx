import { useEffect, useState } from "react";
import { Link } from "react-router";
import { supabase } from "@/lib/supabase/client";

type RecentListing = {
  id: string;
  title: string;
  city: string | null;
  province: string | null;
  price_amount: number | null;
  currency_code: string;
  updated_at: string;
};

type DashboardData = {
  listings: number;
  sources: number;
  media: number;
  ready: number;
  recent: RecentListing[];
};

const EMPTY: DashboardData = { listings: 0, sources: 0, media: 0, ready: 0, recent: [] };

function money(amount: number | null, currency: string): string {
  if (amount === null) return "Price not set";
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: currency || "PHP",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function DashboardPage() {
  const [data, setData] = useState<DashboardData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const [listings, sources, media, ready, recent] = await Promise.all([
          supabase.from("listings").select("id", { count: "exact", head: true }),
          supabase.from("source_posts").select("id", { count: "exact", head: true }),
          supabase.from("media_assets").select("id", { count: "exact", head: true }),
          supabase.from("listings").select("id", { count: "exact", head: true }).eq("workflow_status", "ready"),
          supabase.from("listings")
            .select("id,title,city,province,price_amount,currency_code,updated_at")
            .order("updated_at", { ascending: false })
            .limit(5),
        ]);
        const failure = listings.error ?? sources.error ?? media.error ?? ready.error ?? recent.error;
        if (failure) throw failure;
        if (!active) return;
        setData({
          listings: listings.count ?? 0,
          sources: sources.count ?? 0,
          media: media.count ?? 0,
          ready: ready.count ?? 0,
          recent: (recent.data ?? []) as RecentListing[],
        });
      } catch {
        if (active) setError("Could not load dashboard data. Check your connection and database access.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  return (
    <div className="dashboard-page">
      <header className="page-header dashboard-header">
        <div>
          <h2>Dashboard</h2>
          <p>Your property listings and content intake at a glance.</p>
        </div>
        <Link className="btn dashboard-action" to="/imports">+ Add listing</Link>
      </header>

      {error && <div className="form-error" role="alert">{error}</div>}

      <div className="cards dashboard-cards">
        <div className="card">
          <div className="label">Total listings</div>
          <div className="value">{loading ? "—" : data.listings}</div>
        </div>
        <div className="card">
          <div className="label">Source posts</div>
          <div className="value">{loading ? "—" : data.sources}</div>
        </div>
        <div className="card">
          <div className="label">Media links</div>
          <div className="value">{loading ? "—" : data.media}</div>
        </div>
        <div className="card">
          <div className="label">Ready listings</div>
          <div className="value">{loading ? "—" : data.ready}</div>
        </div>
      </div>

      <section className="card dashboard-recent">
        <div className="dashboard-section-heading">
          <div>
            <h3>Recently updated</h3>
            <p>Latest property records in your workspace.</p>
          </div>
          <Link to="/imports">View all listings</Link>
        </div>
        {loading ? <p className="dashboard-muted">Loading recent listings…</p> : data.recent.length === 0 ? (
          <div className="dashboard-empty">
            <p>No listings yet. Add a property to start building your workspace.</p>
            <Link className="btn" to="/imports">Create first listing</Link>
          </div>
        ) : (
          <div className="dashboard-table-wrap">
            <table className="dashboard-table">
              <thead><tr><th>Property</th><th>Location</th><th>Price</th><th>Updated</th></tr></thead>
              <tbody>
                {data.recent.map((listing) => (
                  <tr key={listing.id}>
                    <td><Link to="/imports">{listing.title}</Link></td>
                    <td>{[listing.city, listing.province].filter(Boolean).join(", ") || "—"}</td>
                    <td>{money(listing.price_amount, listing.currency_code)}</td>
                    <td>{new Date(listing.updated_at).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
