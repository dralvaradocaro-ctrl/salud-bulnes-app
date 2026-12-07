// Interruptores temporales del sitio. Para restituir el comportamiento normal,
// cambia el valor aquí y vuelve a desplegar: no hay que tocar nada más.

// true  → sin credencial PROA/MediSpense solo se ven Protocolo de insulina y
//         NRS-2002; el resto muestra la landing "En desarrollo".
// false → sitio abierto como antes (portada normal, todas las páginas).
export const SITIO_RESTRINGIDO = true;

// false → certificados médicos sin QR ni código, sin registro en la base y
//         con /VerificarCertificado desactivado.
// true  → QR, código, registro y verificador como antes.
export const CERTIFICADO_VERIFICACION = false;
