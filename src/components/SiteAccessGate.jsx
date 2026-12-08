import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Construction, Home, LockKeyhole, Syringe } from 'lucide-react';
import { AuthProvider, useAuth } from '@/medispense/contexts/AuthContext';
import { conAccesoMedispense } from '@/components/MedispenseAccess';
import { SITIO_RESTRINGIDO } from '@/lib/featureFlags';

// Páginas abiertas sin credenciales. Con sesión MediSpense (la misma de PROA)
// el acceso es libre a toda la app.
export const PUBLIC_PAGES = new Set(['ProtocoloInsulina', 'NRS2002', 'FormulariosHODOM', 'Ingresar']);

export function SiteAccessProvider({ children }) {
  return <AuthProvider>{children}</AuthProvider>;
}

export function useSiteAccess() {
  const { user, loading } = useAuth();
  // Con el interruptor apagado (src/lib/featureFlags.js) todo queda abierto como antes.
  if (!SITIO_RESTRINGIDO) return { authorized: true, loading: false };
  return { authorized: Boolean(user), loading };
}

const SHORTCUTS = [
  { to: '/ProtocoloInsulina', title: 'Protocolo de insulina', detail: 'Hospitalizados', icon: Syringe },
  { to: '/NRS2002', title: 'NRS-2002', detail: 'Tamizaje nutricional', icon: Activity },
  { to: '/FormulariosHODOM', title: 'Formularios HODOM', detail: 'Derivación y consentimiento', icon: Home },
];

export function EnDesarrollo() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50">
      <div className="relative overflow-hidden">
        <div className="absolute top-0 right-0 h-96 w-96 translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-100 opacity-40 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-72 w-72 -translate-x-1/2 translate-y-1/2 rounded-full bg-violet-100 opacity-40 blur-3xl" />
        <div className="relative mx-auto flex min-h-screen max-w-5xl flex-col items-center justify-center px-4 py-16 text-center">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-2 text-sm font-medium text-amber-800">
            <Construction className="h-4 w-4" />
            En desarrollo
          </div>
          <h1 className="mb-4 text-4xl font-bold tracking-tight text-slate-900 md:text-5xl">
            Guía Clínica
            <span className="text-blue-600"> Hospital Bulnes</span>
          </h1>
          <p className="mx-auto max-w-2xl text-lg text-slate-600">
            Estamos trabajando en la plataforma. Por ahora están disponibles:
          </p>
          <div className="mt-10 grid w-full max-w-4xl gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SHORTCUTS.map(({ to, title, detail, icon: Icon }) => (
              <Link key={to} to={to} className="group flex items-center gap-4 rounded-2xl border border-slate-100 bg-white p-5 text-left shadow-sm transition-all hover:border-blue-200 hover:shadow-md">
                <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-blue-100 text-blue-700 transition-colors group-hover:bg-blue-600 group-hover:text-white"><Icon className="h-6 w-6" /></span>
                <span><span className="block text-lg font-semibold text-slate-900">{title}</span><span className="block text-sm text-slate-500">{detail}</span></span>
              </Link>
            ))}
          </div>
          <Link to="/Ingresar" className="mt-12 inline-flex items-center gap-1.5 text-xs text-slate-400 underline-offset-2 hover:text-slate-700 hover:underline">
            <LockKeyhole className="h-3.5 w-3.5" /> Ingresar
          </Link>
        </div>
      </div>
    </div>
  );
}

// Tras iniciar sesión con la credencial de PROA vuelve al inicio, ya con acceso libre.
function VolverAlInicio() {
  const navigate = useNavigate();
  useEffect(() => { navigate('/', { replace: true }); }, [navigate]);
  return null;
}
export const Ingresar = conAccesoMedispense(VolverAlInicio);
