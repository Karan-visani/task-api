'use client';

import { useActionState, useEffect, useState, startTransition } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';

import {
  CreateTaskInputSchema,
  type CreateTaskInput,
  type CreateTaskInputRaw,
} from '@task-api/shared';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

import { createTaskAction } from '@/actions/task-actions';
import { initialCreateTaskState } from '@/actions/task-action-types';

export function TaskDialog() {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateTaskInputRaw, unknown, CreateTaskInput>({
    resolver: zodResolver(CreateTaskInputSchema),
    defaultValues: {
      title: '',
      priority: 'medium',
      completed: false,
      dueDate: undefined,
    },
  });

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

  const onSubmit = (values: CreateTaskInput) => {
    const formData = new FormData();

    formData.set('title', values.title);
    formData.set('priority', values.priority);

    if (values.dueDate) {
      formData.set('dueDate', values.dueDate.toISOString());
    }

    startTransition(() => {
      formAction(formData);
    });
  };

  useEffect(() => {
    if (state.success) {
      reset();

      toast.success(state.message);

      void queryClient.invalidateQueries({
        queryKey: ['tasks'],
      });
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state.success, state.message, state.data?.id, queryClient, reset]);

  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);

        if (!value) {
          reset();
        }
      }}
    >
      <DialogTrigger render={<Button />}>+ Add Task</DialogTrigger>

      <DialogContent>
        <DialogHeader>
          <DialogTitle>Create New Task</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="title" className="text-sm font-medium">
              Task title
            </label>

            <Input
              id="title"
              placeholder="e.g. Complete Week 10 TanStack Query Integration"
              disabled={isPending}
              {...register('title')}
            />

            {errors.title && (
              <p className="text-sm text-red-500">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <label htmlFor="priority" className="text-sm font-medium">
              Priority
            </label>

            <select
              id="priority"
              disabled={isPending}
              className="w-full rounded-md border bg-background px-3 py-2 text-sm"
              {...register('priority')}
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
            </select>

            {errors.priority && (
              <p className="text-sm text-red-500">{errors.priority.message}</p>
            )}
          </div>

          {state.message && !state.success && (
            <p className="text-sm text-destructive">{state.message}</p>
          )}

          <div className="space-y-2">
            <label htmlFor="dueDate" className="text-sm font-medium">
              Deadline (optional)
            </label>

            <Input
              id="dueDate"
              type="datetime-local"
              disabled={isPending}
              {...register('dueDate', {
                setValueAs: (value) => (value ? new Date(value) : undefined),
              })}
            />

            {errors.dueDate && (
              <p className="text-sm text-red-500">{errors.dueDate.message}</p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? 'Creating...' : 'Add Task'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
