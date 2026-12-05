import { statfs } from 'node:fs/promises'
import { STORAGE } from '#shared/config/storage'
import type { VolumeUsage } from '#shared/contracts/admin'
import { reportProblem } from '#server/core/alerts/error-reporting'
import { describeCondition } from '#server/core/alerts/system-problem'
import { getAppConfig } from '#server/core/config/app-config'
import { describeError, logger } from '#server/core/logging/logger'

const PERCENT = 100
const MILLISECONDS_PER_MINUTE = 60_000

/** Every place the app writes to: photos, logs and any extra path (e.g. the database volume mounted read-only). */
function listWatchedPaths(): { name: string, path: string }[] {
  const config = getAppConfig()
  return [
    { name: 'files', path: config.FILES_DIR },
    { name: 'logs', path: config.LOG_DIR },
    ...config.STORAGE_WATCH_PATHS.map(path => ({ name: path, path })),
  ]
}

async function measureVolume(name: string, path: string): Promise<VolumeUsage | null> {
  try {
    const info = await statfs(path)
    const totalBytes = info.blocks * info.bsize
    const usedBytes = (info.blocks - info.bfree) * info.bsize
    return { name, path, totalBytes, usedBytes, percent: totalBytes ? Math.round((usedBytes / totalBytes) * PERCENT) : 0 }
  }
  catch (error) {
    logger.warn('disk usage could not be measured', { path, error: describeError(error) })
    return null
  }
}

/** Usage of every watched volume (the same file system is listed once). */
export async function measureVolumes(): Promise<VolumeUsage[]> {
  const measured = await Promise.all(listWatchedPaths().map(({ name, path }) => measureVolume(name, path)))
  const seen = new Set<string>()
  return measured.filter((volume): volume is VolumeUsage => {
    if (!volume) return false
    const key = `${volume.totalBytes}:${volume.usedBytes}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}

async function checkVolumes(): Promise<void> {
  for (const volume of await measureVolumes()) {
    if (volume.percent < STORAGE.usageAlertPercent) continue
    reportProblem(describeCondition(
      'storage_usage', volume.path,
      `Disk almost full: ${volume.path} at ${volume.percent} %`,
      `Volume: ${volume.name}\nPath: ${volume.path}\nUsed: ${volume.usedBytes} of ${volume.totalBytes} bytes (${volume.percent} %)`,
    ))
  }
}

/** Measures now and then every few minutes; @returns the timer, so the process can stop it */
export function startStorageWatch(): NodeJS.Timeout {
  void checkVolumes()
  const timer = setInterval(() => void checkVolumes(), STORAGE.usageCheckIntervalMinutes * MILLISECONDS_PER_MINUTE)
  timer.unref()
  return timer
}
