'use client';

import { startTransition, useActionState, useEffect, useMemo } from 'react';
import type { FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { updateTaskAction } from '@/actions/updateTaskAction';
import { initialUpdateTaskState } from '@/actions/updateTaskTypes';
import { toast } from 'sonner';

type EditTaskDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  taskId: number;
  initialTitle: string;
  initialCompleted: boolean;
  initialPriority: 'low' | 'medium' | 'high';
  initialDueDate: string | null;
};

export function EditTaskDialog({
  open,
  onOpenChange,
  taskId,
  initialTitle,
  initialCompleted,
  initialPriority,
  initialDueDate,
}: EditTaskDialogProps) {
  const [state, formAction, isPending] = useActionState(
    updateTaskAction,
    initialUpdateTaskState,
  );

  const queryClient = useQueryClient();

  const formattedDueDate = useMemo(() => {
    if (!initialDueDate) return '';

    const date = new Date(initialDueDate);

    if (Number.isNaN(date.getTime())) return '';

    return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  }, [initialDueDate]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const formData = new FormData(event.currentTarget);
    const dueDate = formData.get('dueDate');

    if (typeof dueDate === 'string' && dueDate) {
      const parsedDate = new Date(dueDate);

      if (Number.isNaN(parsedDate.getTime())) {
        toast.error('Please enter a valid deadline.');
        return;
      }

      formData.set('dueDate', parsedDate.toISOString());
    }

    startTransition(() => {
      formAction(formData);
    });
  }

  useEffect(() => {
    if (state.success && state.data) {
      toast.success(state.message);

      void queryClient.invalidateQueries({
        queryKey: ['tasks'],
      });

      onOpenChange(false);
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state.success, state.data, state.message, queryClient, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Task</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <Input type="hidden" name="id" value={taskId} />

          <div className="space-y-2">
            <label
              htmlFor={`edit-title-${taskId}`}
              className="text-sm font-medium"
            >
              Task title
            </label>

            <Input
              key={`title-${taskId}`}
              id={`edit-title-${taskId}`}
              defaultValue={initialTitle}
              name="title"
              disabled={isPending}
            />

            {!state.success && state.errors?.title && (
              <p className="text-sm text-destructive">
                {state.errors.title[0]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor={`edit-priority-${taskId}`}
              className="text-sm font-medium"
            >
              Priority
            </label>

            <select
              key={`priority-${taskId}`}
              id={`edit-priority-${taskId}`}
              name="priority"
              defaultValue={initialPriority}
              disabled={isPending}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>

            {!state.success && state.errors?.priority && (
              <p className="text-sm text-destructive">
                {state.errors.priority[0]}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <label
              htmlFor={`edit-dueDate-${taskId}`}
              className="text-sm font-medium"
            >
              Deadline (optional)
            </label>

            <Input
              key={`dueDate-${taskId}-${initialDueDate ?? 'empty'}`}
              id={`edit-dueDate-${taskId}`}
              type="datetime-local"
              name="dueDate"
              defaultValue={formattedDueDate}
              disabled={isPending}
            />

            {!state.success && state.errors?.dueDate && (
              <p className="text-sm text-destructive">
                {state.errors.dueDate[0]}
              </p>
            )}
          </div>

          <label className="flex items-center gap-3 text-sm">
            <input
              key={`completed-${taskId}`}
              type="checkbox"
              name="completed"
              defaultChecked={initialCompleted}
              disabled={isPending}
            />
            Completed
          </label>

          {state.message && !state.success && (
            <p className="text-sm text-destructive">{state.message}</p>
          )}

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
