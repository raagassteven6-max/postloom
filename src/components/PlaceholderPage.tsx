interface Props {
  title: string;
  description: string;
}

export function PlaceholderPage({ title, description }: Props) {
  return (
    <div>
      <header className="page-header">
        <h2>{title}</h2>
        <p>{description}</p>
      </header>
      <div className="placeholder-box">
        Module scaffold in place — implementation begins in its assigned milestone.
      </div>
    </div>
  );
}
