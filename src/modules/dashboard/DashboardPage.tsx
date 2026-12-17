/**
 * Dashboard — operational overview (Milestone 1 shell).
 * Widgets render from real data as modules land; counts are
 * application-wide, never Page-conflated.
 */
export function DashboardPage() {
  return (
    <div>
      <header className="page-header">
        <h2>Dashboard</h2>
        <p>Application-wide operational overview. Select a Page to see Page-scoped detail.</p>
      </header>
      <div className="cards">
        <div className="card">
          <div className="label">Connected Pages</div>
          <div className="value">—</div>
        </div>
        <div className="card">
          <div className="label">Pending approvals</div>
          <div className="value">—</div>
        </div>
        <div className="card">
          <div className="label">Scheduled publications</div>
          <div className="value">—</div>
        </div>
        <div className="card">
          <div className="label">Jobs needing attention</div>
          <div className="value">—</div>
        </div>
      </div>
    </div>
  );
}
