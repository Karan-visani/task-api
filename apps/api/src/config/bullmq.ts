const redisUrl = new URL(process.env.REDIS_URL || 'redis://127.0.0.1:6379');

export const bullmqConnection = {
  host: redisUrl.hostname,
  port: Number(redisUrl.port || 6379),

  ...(redisUrl.username
    ? { username: decodeURIComponent(redisUrl.username) }
    : {}),

  ...(redisUrl.password
    ? { password: decodeURIComponent(redisUrl.password) }
    : {}),

  db: Number(redisUrl.pathname.slice(1) || 0),

  ...(redisUrl.protocol === 'rediss:' ? { tls: {} } : {}),
};
