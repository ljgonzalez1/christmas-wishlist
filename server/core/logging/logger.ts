import { ALERTS } from '#shared/config/alerts'
import { appendLogLine } from './log-file'
import { maskSecrets } from './redact'

/**
 * Structured logging to stdout (docker logs / journald) and to the rolling log file. Plain console.* output of
 * libraries reaches the file too once captureConsoleOutput() ran.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'
export type LogFields = Record<string, string | number | boolean | null | undefined>

const LEVEL_RANKS: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 }
let minimumRank = LEVEL_RANKS.info
const recentLines: string[] = []
const consoleWriters = {
  info: console.info.bind(console),
  warn: console.warn.bind(console),
  error: console.error.bind(console),
}

function serializeFields(fields?: LogFields): string {
  return fields && Object.keys(fields).length ? ` ${maskSecrets(JSON.stringify(fields))}` : ''
}

function formatFileLine(level: LogLevel, message: string, fields?: LogFields): string {
  return `${new Date().toISOString()} ${level.toUpperCase().padEnd(5)} ${maskSecrets(message).replace(/\n/g, '\\n')}${serializeFields(fields)}`
}

function rememberLine(line: string): void {
  recentLines.push(line.slice(0, 400))
  if (recentLines.length > ALERTS.recentLogLines) recentLines.shift()
}

function writeEntry(level: LogLevel, message: string, fields?: LogFields): void {
  if (LEVEL_RANKS[level] < minimumRank) return
  const writer = level === 'error' ? consoleWriters.error : level === 'warn' ? consoleWriters.warn : consoleWriters.info
  writer(`[${level}] ${maskSecrets(message)}${serializeFields(fields)}`)
  const line = formatFileLine(level, message, fields)
  rememberLine(line)
  appendLogLine(line)
}

/** The last log lines (newest last): the "mini log" attached to a problem. */
export function readRecentLogLines(count: number): string[] {
  return recentLines.slice(-count)
}

export const logger = {
  debug: (message: string, fields?: LogFields) => writeEntry('debug', message, fields),
  info: (message: string, fields?: LogFields) => writeEntry('info', message, fields),
  warn: (message: string, fields?: LogFields) => writeEntry('warn', message, fields),
  error: (message: string, fields?: LogFields) => writeEntry('error', message, fields),
}

export function setLogLevel(level: LogLevel): void {
  minimumRank = LEVEL_RANKS[level]
}

/** Short description of any thrown value, safe for logs. */
export function describeError(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`.slice(0, 500)
  return String(error).slice(0, 500)
}

function formatConsoleArguments(values: unknown[]): string {
  return values.map(value => (typeof value === 'string' ? value : value instanceof Error ? value.message : JSON.stringify(value) ?? String(value))).join(' ')
}

/** Copies plain console.* output (from libraries) into the log file. */
export function captureConsoleOutput(): void {
  const wrap = (level: LogLevel, original: (...values: unknown[]) => void) => (...values: unknown[]) => {
    // A library's own lines (the dev server prints every URL it serves) lose their secrets too
    original(...values.map(value => (typeof value === 'string' ? maskSecrets(value) : value)))
    const message = formatConsoleArguments(values)
    // Entries written by writeEntry() are already in the file
    if (LEVEL_RANKS[level] >= minimumRank && !/^\[(?:debug|info|warn|error)\] /.test(message)) appendLogLine(formatFileLine(level, message.slice(0, 8000)))
  }
  console.log = wrap('info', console.log.bind(console))
  console.info = wrap('info', consoleWriters.info)
  console.warn = wrap('warn', consoleWriters.warn)
  console.error = wrap('error', consoleWriters.error)
}
