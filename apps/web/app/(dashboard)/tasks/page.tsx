'use client';

import { useState } from 'react';

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';

import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  arrayMove,
} from '@dnd-kit/sortable';

import { TaskDialog } from '@/components/tasks/task-dialog';
import { SortableTaskRow } from '@/components/tasks/sortable-task-row';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

import { useTasks } from '@/hooks/use-tasks';
import { useReorderTasks } from '@/hooks/use-reorder-tasks';
import { useTaskEvents } from '@/hooks/use-task-events';

export default function TasksPage() {
  useTaskEvents();
  const [cursor, setCursor] = useState<number | undefined>();

  const { data, isLoading, isError, error } = useTasks(cursor);
  const reorderMutation = useReorderTasks(cursor);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  if (isLoading) {
    return (
      <div className="p-8">
        <p>Loading tasks...</p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-8">
        <p>Failed to load tasks.</p>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
      </div>
    );
  }

  const tasks = data?.data ?? [];
  const nextCursor = data?.nextCursor;

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const oldIndex = tasks.findIndex((task) => task.id === active.id);

    const newIndex = tasks.findIndex((task) => task.id === over.id);

    if (oldIndex === -1 || newIndex === -1) return;

    const activeTask = tasks[oldIndex];
    const overTask = tasks[newIndex];

    if (!activeTask || !overTask) return;

    if (activeTask.userId !== overTask.userId) {
      toast.error('Tasks can only be reordered within the same user.');
      return;
    }

    const reorderedTasks = arrayMove(tasks, oldIndex, newIndex);

    reorderMutation.mutate({
      taskIds: reorderedTasks
        .filter((task) => task.userId === activeTask.userId)
        .map((task) => task.id),
    });
  }

  return (
    <div className="p-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold">Tasks</h1>
          <p className="mt-2 text-muted-foreground">
            Manage your tasks and stay organized.
          </p>
        </div>

        <TaskDialog />
      </div>

      {tasks.length === 0 && (
        <div className="p-10 text-center">
          <h2 className="font-medium">No tasks yet</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Create your first task to get started.
          </p>
        </div>
      )}

      <div className="overflow-hidden rounded-xl border">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={tasks.map((task) => task.id)}
            strategy={verticalListSortingStrategy}
          >
            {tasks.map((task, index) => (
              <SortableTaskRow
                key={task.id}
                task={task}
                isLast={index === tasks.length - 1}
              />
            ))}
          </SortableContext>
        </DndContext>

        {nextCursor != null && (
          <div className="flex justify-center p-4">
            <Button type="button" onClick={() => setCursor(nextCursor)}>
              Next
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
