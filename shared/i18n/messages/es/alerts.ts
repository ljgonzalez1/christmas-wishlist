/** Spanish texts: problems the app cannot solve by itself (admin's e-mail digest and log). */
export const alerts = {
  kinds: {
    database_unreachable: {
      title: 'La base de datos no responde',
      explanation: 'El sitio no logra conectarse a PostgreSQL, así que nadie puede entrar ni guardar cambios.',
      action: 'Revisa que el contenedor «db» esté encendido y tenga espacio en disco: docker compose ps',
    },
    database_error: {
      title: 'La base de datos rechazó una operación',
      explanation: 'PostgreSQL respondió con un error inesperado. Puede ser un dato que no cumple una regla o un problema interno.',
      action: 'Revisa el detalle técnico; si se repite, revisa los registros: docker compose logs db',
    },
    disk_full: {
      title: 'No queda espacio en disco',
      explanation: 'El servidor no pudo escribir porque el disco está lleno. Las fotos y los cambios pueden perderse.',
      action: 'Libera espacio o agranda el disco de la máquina, la VM o el LXC.',
    },
    storage_usage: {
      title: 'El disco está casi lleno',
      explanation: 'Un volumen usado por el sitio superó el límite de uso. Si se llena, el sitio dejará de guardar datos.',
      action: 'Libera espacio o agranda el disco antes de que se llene.',
    },
    file_store: {
      title: 'No se pueden guardar fotos',
      explanation: 'La carpeta de fotos no tiene permisos de escritura o es de solo lectura.',
      action: 'Revisa el volumen «files» y sus permisos (FILES_DIR).',
    },
    timeout: {
      title: 'Algo tardó demasiado',
      explanation: 'Una operación no terminó a tiempo. Suele pasar con el servidor sobrecargado o un servicio lento.',
      action: 'Si se repite, revisa la carga del servidor (CPU, memoria, disco).',
    },
    external_service: {
      title: 'Un servicio externo falló',
      explanation: 'No respondió un servicio de internet que el sitio usa (tipo de cambio, contraseñas filtradas o correo).',
      action: 'Suele resolverse solo. Si se repite, revisa la conexión a internet del servidor.',
    },
    unexpected: {
      title: 'Error inesperado',
      explanation: 'El sitio encontró un error que no sabe resolver por sí mismo.',
      action: 'El detalle técnico indica dónde ocurrió; compártelo con quien mantiene el sitio.',
    },
    api_unreachable: {
      title: 'La API no responde',
      explanation: 'El vigilante no obtuvo respuesta de la API por ninguna de las vías que prueba (red interna, dirección pública y hosts permitidos).',
      action: 'Revisa el contenedor «app»: docker compose ps y docker compose logs app',
    },
    pages_unreachable: {
      title: 'El sitio no carga',
      explanation: 'El vigilante no logró abrir la página de inicio por ninguna de las vías que prueba.',
      action: 'Revisa el contenedor «app» y el proxy inverso que esté delante.',
    },
  },
}
