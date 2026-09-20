export default function HomePage() {
  return (
    <main className="page-shell">
      <section className="hero-card">
        <p className="eyebrow">Welcome</p>
        <h1>ItsAllFood</h1>
        <p className="subtitle">
          Your food discovery and planning hub for great meals, smarter choices,
          and easy inspiration.
        </p>
        <div className="cta-row">
          <button type="button">Explore meals</button>
          <button type="button" className="secondary">
            View menu
          </button>
        </div>
      </section>
    </main>
  );
}
