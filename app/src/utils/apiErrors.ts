import { isAxiosError } from "axios";

interface ApiErrorBody {
  message?: string;
  errors?: Record<string, string[]>;
}

export interface ApiErrorDetails {
  message?: string;
  errors?: Record<string, string[]>;
  status?: number;
}

export function getApiErrorDetails(error: unknown): ApiErrorDetails {
  if (isAxiosError<ApiErrorBody>(error)) {
    return {
      message: error.response?.data?.message ?? error.message,
      errors: error.response?.data?.errors,
      status: error.response?.status,
    };
  }

  if (error instanceof Error) return { message: error.message };
  return {};
}
