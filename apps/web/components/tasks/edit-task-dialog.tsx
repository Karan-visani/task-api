'use client';

import { useActionState, useEffect } from 'react';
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
};

export function EditTaskDialog({
  open,
  onOpenChange,
  taskId,
  initialTitle,
  initialCompleted,
  initialPriority,
}: EditTaskDialogProps) {
  // const {
  //     register,
  //     handleSubmit,
  //     reset,
  //     formState: { errors ,isSubmitting},
  //   } = useForm<UpdateTaskInput>({
  //     resolver: zodResolver(UpdateTaskInputSchema),
  //     defaultValues: {
  //     title: initialTitle,
  //     completed: initialCompleted,
  //     priority: initialPriority, },
  //   })

  const [state, formAction, isPending] = useActionState(
    updateTaskAction,
    initialUpdateTaskState,
  );
  const queryClient = useQueryClient();

  const hasTaskData = Boolean(state.data);

  useEffect(() => {
    if (state.success && hasTaskData) {
      toast.success(state.message);

      void queryClient.invalidateQueries({
        queryKey: ['tasks'],
      });

      onOpenChange(false);
    } else if (state.message) {
      toast.error(state.message);
    }
  }, [state.success, state.message, hasTaskData, queryClient, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit Task</DialogTitle>
        </DialogHeader>

        <form action={formAction} className="space-y-5">
          <Input type="hidden" name="id" value={taskId} />
          <div className="space-y-2">
            <label
              htmlFor={`edit-title-${taskId}`}
              className="text-sm font-medium"
            >
              Task title
            </label>

            <Input
              id={`edit-title-${taskId}`}
              defaultValue={initialTitle}
              name="title"
              disabled={isPending}
            />
            {!state.success && state.errors.title && (
              <p>{state.errors.title[0]}</p>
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
            {!state.success && state.errors.priority && (
              <p>{state.errors.priority[0]}</p>
            )}
          </div>

          <label className="flex items-center gap-3 text-sm">
            <input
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
