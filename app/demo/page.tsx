import Dashboard from "../dashboard";
export default async function Demo({
  searchParams,
}: {
  searchParams: Promise<{ preview?: string }>;
}) {
  return <Dashboard preview={(await searchParams).preview === "1"} />;
}
