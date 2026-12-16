import type { UpdateTaskActionState } from './updateTaskAction';

export const initialUpdateTaskState: UpdateTaskActionState = {
  success: false,
  message: '',
  data: null,
  errors: {},
};
