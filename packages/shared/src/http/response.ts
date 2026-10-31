export function buildSuccessResponse<T>(input: { data: T; message: string }) {
  return { success: true as const, message: input.message, data: input.data };
}

export function buildErrorResponse(input: {
  code: string;
  message: string;
  details?: unknown;
}) {
  const { message, details, code } = input;
  return { success: false as const, error: { code, message, details } };
}

export type SuccessResponseType<T> = ReturnType<typeof buildSuccessResponse<T>>;
export type ErrorResponseType = ReturnType<typeof buildErrorResponse>;
