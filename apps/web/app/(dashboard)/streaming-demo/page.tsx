import { Suspense } from 'react';

async function SlowAnalytics() {
  await new Promise((resolve) => setTimeout(resolve, 5000));

  return (
    <div className="rounded-lg border p-6">
      <h2 className="text-xl font-semibold">Analytics Loaded</h2>

      <p className="mt-2">This section was rendered after 5 seconds.</p>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div className="rounded-md bg-blue-50 p-4">
          <p className="text-sm text-gray-600">Total Tasks</p>
          <p className="text-2xl font-bold">500</p>
        </div>

        <div className="rounded-md bg-green-50 p-4">
          <p className="text-sm text-gray-600">Completed</p>
          <p className="text-2xl font-bold">350</p>
        </div>
      </div>
    </div>
  );
}

export default function StreamingDemoPage() {
  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Streaming Dashboard</h1>

        <p className="mt-2 text-gray-600">
          The dashboard shell renders immediately.
        </p>
      </div>

      <div className="rounded-lg border p-6">
        <h2 className="text-xl font-semibold">Dashboard Overview</h2>

        <p className="mt-2">This content is available immediately.</p>
      </div>

      <Suspense
        fallback={
          <div className="rounded-lg border p-6">
            <p>Loading analytics... Please wait.</p>
          </div>
        }
      >
        <SlowAnalytics />
      </Suspense>
    </div>
  );
}
