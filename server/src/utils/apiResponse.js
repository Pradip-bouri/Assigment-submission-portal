/**
 * Sends a standardized success response envelope: { success: true, data, error: null }.
 */
export function sendSuccess(res, data = null, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    data,
    error: null,
  });
}

/**
 * Sends a standardized error response envelope: { success: false, data: null, error }.
 */
export function sendError(res, code, message, statusCode = 500, details = null) {
  return res.status(statusCode).json({
    success: false,
    data: null,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
  });
}
