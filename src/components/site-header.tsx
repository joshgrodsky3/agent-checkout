const TABS = [
  { href: "/", name: "New run" },
  { href: "/leaderboard", name: "Leaderboard" },
];

export function SiteHeader({ current }: { current?: string }) {
  return (
    <header className="container shop-header">
      <a href="/" className="shop-name">
        Agent Checkout
      </a>
      <nav aria-label="Site">
        {TABS.map((tab) => (
          <a
            key={tab.href}
            href={tab.href}
            aria-current={tab.href === current ? "page" : undefined}
          >
            {tab.name}
          </a>
        ))}
      </nav>
    </header>
  );
}
