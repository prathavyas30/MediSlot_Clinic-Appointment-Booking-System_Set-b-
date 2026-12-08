/**
 * Logs incoming HTTP requests upon response completion:
 * [METHOD] [PATH] [STATUS] [RESPONSE-TIME ms]
 */
export function requestLogger(req, res, next) {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(
      `[${req.method}] [${req.originalUrl}] [${res.statusCode}] [${duration} ms]`
    );
  });
  next();
}
