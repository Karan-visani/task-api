'use client';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { TaskActions } from '@/components/tasks/task-actions';
import { TaskCompletionToggle } from '@/components/tasks/task-completion-toggle';

import type { Task } from '@task-api/shared';

type SortableTaskRowProps = {
  task: Task;
  isLast: boolean;
};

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

      <div className="flex-1">
        <h2 className="font-medium">{task.title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Priority: {task.priority}
        </p>
      </div>

      <TaskCompletionToggle
        taskId={task.id}
        title={task.title}
        completed={task.completed}
        priority={task.priority}
      />

      <TaskActions
        taskId={task.id}
        title={task.title}
        completed={task.completed}
        priority={task.priority}
      />
    </div>
  );
}
