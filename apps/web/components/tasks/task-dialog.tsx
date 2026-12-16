'use client';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { useActionState, useEffect, useRef, useState } from 'react';
import { createTaskAction } from '@/actions/task-actions';
import { useQueryClient } from '@tanstack/react-query';
import { initialCreateTaskState } from '@/actions/task-action-types';
import { toast } from 'sonner';

export function TaskDialog() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const formRef = useRef<HTMLFormElement>(null);

  const handleCreateTask = async (
    previousState: typeof initialCreateTaskState,
    formData: FormData,
  ) => {
    const result = await createTaskAction(previousState, formData);

    if (result.success) {
      setOpen(false);
    }

    return result;
  };

  const [state, formAction, isPending] = useActionState(
    handleCreateTask,
    initialCreateTaskState,
  );

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();

      toast.success(state.message);

      void queryClient.invalidateQueries({
        queryKey: ['tasks'],
      });
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state.success, state.message, state.data?.id, queryClient]);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button />}>+ Add Task</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create New Task</DialogTitle>
        </DialogHeader>

        <form ref={formRef} action={formAction} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="title" className="text-sm font-medium">
              Task title
            </label>

            <Input
              id="title"
              name="title"
              placeholder="e.g. Complete Week 10 TanStack Query Integration"
              disabled={isPending}
            />
            {!state.success && state.errors.title && (
              <p className="text-red-500">{state.errors.title[0]}</p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="priority" className="text-sm font-medium">
              Priority
            </label>

            <select
              id="priority"
              name="priority"
              defaultValue="medium"
              disabled={isPending}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>
            {!state.success && state.errors.priority && (
              <p className="text-red-500">{state.errors.priority[0]}</p>
            )}
          </div>

          {state.message && !state.success && (
            <p className="text-sm text-destructive">{state.message}</p>
          )}

          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Creating...' : 'Add Task'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
