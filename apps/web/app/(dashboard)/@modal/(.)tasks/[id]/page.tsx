'use client';

import { Suspense, use } from 'react';
import { useRouter } from 'next/navigation';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { TaskDetailLoader } from '@/components/tasks/task-detail-loader';

type TaskModalPageProps = {
  params: Promise<{
    id: string;
  }>;
};

function TaskModalContent({ params }: TaskModalPageProps) {
  const { id } = use(params);
  const taskId = Number(id);

  if (!Number.isInteger(taskId) || taskId <= 0) {
    return null;
  }

  return <TaskDetailLoader taskId={taskId} />;
}

export default function TaskModalPage({ params }: TaskModalPageProps) {
  const router = useRouter();

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) router.back();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Task Details</DialogTitle>
        </DialogHeader>

        <Suspense
          fallback={
            <p className="p-4 text-sm text-muted-foreground">Loading task...</p>
          }
        >
          <TaskModalContent params={params} />
        </Suspense>
      </DialogContent>
    </Dialog>
  );
}
