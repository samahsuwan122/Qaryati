import { AppError } from "../../shared/errors/AppError";

export class ExternalServiceError extends AppError {
  constructor(
    statusCode: number,
    code: string,
    message: string,
    public readonly retryable: boolean,
  ) {
    super(statusCode, code, message);
    this.name = "ExternalServiceError";
  }
}