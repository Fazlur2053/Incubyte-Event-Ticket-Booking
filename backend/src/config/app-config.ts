export class AppConfigError extends Error {}

export function readAppConfig(env: NodeJS.ProcessEnv = process.env) {
  const rawPort = env.PORT ?? "3001";
  const port = Number(rawPort);
  if (!/^\d+$/.test(rawPort) || port < 1 || port > 65535) {
    throw new AppConfigError("PORT must be an integer between 1 and 65535.");
  }

  const jwtSecret = env.JWT_SECRET?.trim();
  if (!jwtSecret || Buffer.byteLength(jwtSecret) < 32) {
    throw new AppConfigError("JWT_SECRET must be at least 32 bytes.");
  }

  return { port, jwtSecret };
}
