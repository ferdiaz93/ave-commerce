import "server-only";

/** Hasta que se carguen desde el panel (fase 5), los datos salen de la configuración. */
export function datosTransferencia() {
  const alias = process.env.TRANSFERENCIA_ALIAS;
  return alias ? { alias, titular: process.env.TRANSFERENCIA_TITULAR || null } : null;
}
