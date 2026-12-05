export const revalidate = 10;

const PRERENDERED = ["", "a"];

export function generateStaticParams() {
  return PRERENDERED.map((path) => ({ slug: path ? [path] : [] }));
}

export default async function Page({ params }) {
  const { slug = [] } = await params;
  const path = slug.join("/");
  // Stands in for a slow data fetch on an on-demand page, so the target's prefetch
  // is still in flight when the link is clicked.
  if (!PRERENDERED.includes(path)) await new Promise((resolve) => setTimeout(resolve, 3000));
  return (
    <main>
      <h1>Page: /{path}</h1>
      <p>Rendered at {new Date().toISOString()}</p>
    </main>
  );
}
