import os from "node:os";

export async function getRuntimeMetrics() {
  const cpuCount = Math.max(1, os.cpus().length);
  const cpuStart = process.cpuUsage();
  const timeStart = process.hrtime.bigint();

  await new Promise((resolve) => setTimeout(resolve, 125));

  const cpuUsage = process.cpuUsage(cpuStart);
  const elapsedMicros = Math.max(
    1,
    Number(process.hrtime.bigint() - timeStart) / 1_000,
  );
  const cpuPercent = Math.min(
    100,
    ((cpuUsage.user + cpuUsage.system) / elapsedMicros / cpuCount) * 100,
  );
  const memory = process.memoryUsage();

  return {
    application: {
      cpuPercent: Number(cpuPercent.toFixed(1)),
      rssBytes: memory.rss,
      heapUsedBytes: memory.heapUsed,
      heapTotalBytes: memory.heapTotal,
      externalBytes: memory.external,
      uptimeSeconds: Math.floor(process.uptime()),
      nodeVersion: process.version,
      platform: process.platform,
      architecture: process.arch,
    },
    host: {
      cpuCount,
      totalMemoryBytes: os.totalmem(),
      freeMemoryBytes: os.freemem(),
      uptimeSeconds: Math.floor(os.uptime()),
      operatingSystem: `${os.type()} ${os.release()}`,
    },
  };
}
