"use client";

export default function ErrorPage() {
  return (
    <main className="container narrow">
      <h1>This page did not load</h1>
      <button
        type="button"
        className="button"
        onClick={() => location.reload()}
      >
        Reload the page
      </button>
    </main>
  );
}
