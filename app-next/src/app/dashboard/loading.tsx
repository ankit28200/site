export default function DashboardLoading() {
  return (
    <div className="flex flex-col gap-lg p-lg animate-pulse">
      <div className="h-8 w-48 bg-canvas-soft rounded-md" />
      <div className="h-4 w-72 bg-canvas-soft rounded-md" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-md mt-md">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-24 bg-canvas border border-hairline rounded-md" />
        ))}
      </div>
      <div className="h-64 bg-canvas border border-hairline rounded-md" />
    </div>
  );
}
