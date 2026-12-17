import { useState } from 'react';
import SolicitudAnterior from '@/components/farmaco/SolicitudAnterior';
import SolicitudActualizada from '@/components/farmaco/SolicitudActualizada';

export default function SolicitudFarmacoRestringido() {
  const [version, setVersion] = useState('actual');
  return <>
    <div className="no-print border-b bg-white py-3">
      <div className="page-wide flex flex-wrap items-center gap-3">
        <strong>Versión del formulario</strong>
        <button className="rounded border px-3 py-2" aria-pressed={version === 'actual'} onClick={() => setVersion('actual')}>Actualizada · Antimicrobianos restringidos</button>
        <button className="rounded border px-3 py-2" aria-pressed={version === 'anterior'} onClick={() => setVersion('anterior')}>Anterior · Fármaco restringido y ocasional</button>
      </div>
    </div>
    <div hidden={version !== 'actual'}><SolicitudActualizada /></div>
    <div hidden={version !== 'anterior'}><SolicitudAnterior /></div>
  </>;
}
