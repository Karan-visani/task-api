import { CreateTaskActionState } from './task-actions';

export const initialCreateTaskState: CreateTaskActionState = {
  success: false,
  message: '',
  data: null,
  errors: {},
};
