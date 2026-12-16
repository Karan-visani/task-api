export type ActionSuccess<T> = {
  success: true;
  message: string;
  data: T;
};

export type ActionFailure = {
  success: false;
  message: string;
  data: null;
  errors: Partial<Record<string, string[]>>;
};

export type ActionResult<T> = ActionSuccess<T> | ActionFailure;
