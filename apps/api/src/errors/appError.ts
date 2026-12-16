export class AppError extends Error {
  statusCode: number;

  constructor(message: string, statusCode: number) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AppError';
  }
}

export class NotFoundError extends AppError {
  constructor(message: string) {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

export class BadRequestError extends AppError {
  constructor(message: string) {
    super(message, 400);
    this.name = 'BadRequestError';
  }
}

export type FieldValidationError = {
  field: string;
  message: string;
};

export class ValidationError extends AppError {
  errors: FieldValidationError[];

  constructor(errors: FieldValidationError[]);
  constructor(message: string);
  constructor(message: string, errors: FieldValidationError[]);
  constructor(
    messageOrErrors: string | FieldValidationError[],
    errors?: FieldValidationError[],
  ) {
    super(
      typeof messageOrErrors === 'string'
        ? messageOrErrors
        : 'Validation failed',
      400,
    );
    this.name = 'ValidationError';
    this.errors =
      typeof messageOrErrors === 'string' ? (errors ?? []) : messageOrErrors;
  }
}
