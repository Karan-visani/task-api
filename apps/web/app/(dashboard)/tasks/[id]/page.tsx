import { Suspense } from 'react';
import { TaskDetailLoader } from '@/components/tasks/task-detail-loader';

type TaskPageProps = {
  params: Promise<{
    id: string;
  }>;
};

async function TaskContent({ params }: TaskPageProps) {
  const { id } = await params;
  const taskId = Number(id);

  if (!Number.isInteger(taskId) || taskId <= 0) {
    return <p className="p-8">Invalid task ID.</p>;
  }

  return (
    <div className="p-8">
      <h1 className="mb-6 text-2xl font-semibold">Task Details</h1>
      <TaskDetailLoader taskId={taskId} />
    </div>
  );
}

export default function TaskPage({ params }: TaskPageProps) {
  return (
    <Suspense fallback={<p className="p-8">Loading task...</p>}>
      <TaskContent params={params} />
    </Suspense>
  );
}
