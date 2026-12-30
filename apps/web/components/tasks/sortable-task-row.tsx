'use client';

import { useEffect, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { TaskActions } from '@/components/tasks/task-actions';
import { TaskCompletionToggle } from '@/components/tasks/task-completion-toggle';
import { TaskAttachments } from '@/components/tasks/task-attachments';

import type { Task } from '@task-api/shared';
import Link from 'next/link';

type SortableTaskRowProps = {
  task: Task;
  isLast: boolean;
};

const MAX_TIMEOUT_MS = 2_147_483_647;

export function SortableTaskRow({ task, isLast }: SortableTaskRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const dueDate = task.dueDate ? new Date(task.dueDate) : null;
  const dueDateTimestamp = dueDate?.getTime() ?? null;
  const [currentTime, setCurrentTime] = useState<number | null>(null);

  useEffect(() => {
    if (
      dueDateTimestamp === null ||
      task.completed ||
      (currentTime !== null && currentTime > dueDateTimestamp)
    ) {
      return;
    }

    const delay = Math.min(
      Math.max(dueDateTimestamp - Date.now() + 1, 0),
      MAX_TIMEOUT_MS,
    );
    const timeoutId = window.setTimeout(
      () => setCurrentTime(Date.now()),
      delay,
    );

    return () => window.clearTimeout(timeoutId);
  }, [currentTime, dueDateTimestamp, task.completed]);

  const isOverdue =
    dueDateTimestamp !== null &&
    currentTime !== null &&
    dueDateTimestamp < currentTime &&
    !task.completed;

  const formattedDueDate = dueDate
    ? new Intl.DateTimeFormat('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(dueDate)
    : null;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-4 p-5 ${
        !isLast ? 'border-b' : ''
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab touch-none text-muted-foreground active:cursor-grabbing"
        aria-label={`Drag ${task.title} to reorder`}
      >
        ⠿
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="font-medium">
              <Link href={`/tasks/${task.id}`} className="hover:underline">
                {task.title}
              </Link>
            </h2>

            <p className="mt-1 text-sm text-muted-foreground">
              Priority: {task.priority}
            </p>

            <p className="mt-1 text-sm">
              {formattedDueDate ? (
                <>
                  <span className="text-muted-foreground">
                    Due: {formattedDueDate}
                  </span>

                  {isOverdue && (
                    <span className="ml-2 font-medium text-destructive">
                      Overdue
                    </span>
                  )}
                </>
              ) : (
                <span className="text-muted-foreground">No deadline</span>
              )}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <TaskCompletionToggle
              taskId={task.id}
              title={task.title}
              completed={task.completed}
              priority={task.priority}
              dueDate={task.dueDate}
            />

            <TaskActions
              taskId={task.id}
              title={task.title}
              completed={task.completed}
              priority={task.priority}
              dueDate={task.dueDate}
            />
          </div>
        </div>

        <TaskAttachments taskId={task.id} />
      </div>
    </div>
  );
}
