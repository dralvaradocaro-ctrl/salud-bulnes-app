import { Navigate } from 'react-router-dom';
import { createPageUrl } from '@/utils';

// Mantener los enlaces antiguos operativos sin habilitar el generador múltiple.
export default function VariosDocumentos() {
  return <Navigate to={createPageUrl('Templates')} replace />;
}
