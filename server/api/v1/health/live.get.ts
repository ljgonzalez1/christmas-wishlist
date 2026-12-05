import { readProcessRole, type ProcessRole } from '#server/core/deployment/process-role'

interface LivenessAnswer {
  alive: true
  role: ProcessRole
}

/** The process answers HTTP (no database involved): what the sentinel and the sentinel's own health check ask. */
export default defineEventHandler((event): LivenessAnswer => {
  setResponseHeader(event, 'cache-control', 'no-store')
  return { alive: true, role: readProcessRole() }
})
