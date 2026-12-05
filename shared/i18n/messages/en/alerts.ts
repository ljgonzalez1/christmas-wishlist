/** English texts: problems the app cannot solve by itself (admin's e-mail digest and log). */
export const alerts = {
  kinds: {
    database_unreachable: {
      title: 'The database is not answering',
      explanation: 'The site cannot connect to PostgreSQL, so nobody can sign in or save changes.',
      action: 'Check that the "db" container is running and has disk space: docker compose ps',
    },
    database_error: {
      title: 'The database rejected an operation',
      explanation: 'PostgreSQL answered with an unexpected error: data that breaks a rule, or an internal problem.',
      action: 'Read the technical detail; if it repeats, check the logs: docker compose logs db',
    },
    disk_full: {
      title: 'No disk space left',
      explanation: 'The server could not write because the disk is full. Photos and changes may be lost.',
      action: 'Free space or grow the disk of the machine, VM or LXC.',
    },
    storage_usage: {
      title: 'The disk is almost full',
      explanation: 'A volume used by the site went over the usage limit. When it fills up, the site stops saving data.',
      action: 'Free space or grow the disk before it fills up.',
    },
    file_store: {
      title: 'Photos cannot be saved',
      explanation: 'The photo folder is not writable or is read-only.',
      action: 'Check the "files" volume and its permissions (FILES_DIR).',
    },
    timeout: {
      title: 'Something took too long',
      explanation: 'An operation did not finish in time. It usually means an overloaded server or a slow service.',
      action: 'If it repeats, check the server load (CPU, memory, disk).',
    },
    external_service: {
      title: 'An external service failed',
      explanation: 'An Internet service the site uses (exchange rates, leaked passwords or mail) did not answer.',
      action: 'It usually fixes itself. If it repeats, check the server\'s Internet connection.',
    },
    unexpected: {
      title: 'Unexpected error',
      explanation: 'The site hit an error it does not know how to solve by itself.',
      action: 'The technical detail says where it happened; share it with whoever maintains the site.',
    },
    api_unreachable: {
      title: 'The API is not answering',
      explanation: 'The watcher got no answer from the API through any of the routes it tries (internal network, public address and allowed hosts).',
      action: 'Check the "app" container: docker compose ps and docker compose logs app',
    },
    pages_unreachable: {
      title: 'The site does not load',
      explanation: 'The watcher could not open the home page through any of the routes it tries.',
      action: 'Check the "app" container and the reverse proxy in front of it.',
    },
  },
}
