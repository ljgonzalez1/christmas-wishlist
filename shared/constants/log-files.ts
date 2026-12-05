/** The rolling log's files (server/core/logging/log-file): the current one and its rotated archives. */
export const LOG_CURRENT_FILE = 'lista.log'
export const LOG_ARCHIVE_NAME_PATTERN = /^lista-\d{8}T\d{6}Z(?:-\d+)?\.tar\.gz$/
