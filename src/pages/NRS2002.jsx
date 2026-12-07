import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import NRS2002Calculator from '@/components/calculators/NRS2002Calculator';

// Acceso directo al tamizaje NRS-2002 (abierto sin credenciales).
export default function NRS2002() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-4xl px-4 py-6">
      <Button variant="ghost" size="sm" onClick={() => navigate(-1)} className="mb-3">
        <ChevronLeft className="mr-1 h-4 w-4" /> Volver
      </Button>
      <NRS2002Calculator />
    </div>
  );
}
