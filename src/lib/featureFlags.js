// Interruptores temporales del sitio. Para restituir el comportamiento normal,
// cambia el valor aquí y vuelve a desplegar: no hay que tocar nada más.

// true  → sin credencial PROA/MediSpense solo se ven Protocolo de insulina y
//         NRS-2002; el resto muestra la landing "En desarrollo".
// false → sitio abierto como antes (portada normal, todas las páginas).
export const SITIO_RESTRINGIDO = true;

// false → certificados médicos sin QR ni código, sin registro en la base y
//         con /VerificarCertificado desactivado.
// true  → permite elegir QR y registro en el formulario; habilita el verificador.
export const CERTIFICADO_VERIFICACION = true;

// true  → la inteligencia artificial queda solo en el buscador general.
//         Agenda médica (Corregir/Sugerir IA), Visita PROA (Sugerencia),
//         asistente cardiovascular e ingreso de recetas con IA desactivados.
// false → IA habilitada en todos los módulos como antes.
export const IA_SOLO_BUSCADOR = true;

// false → la descripción no se muestra bajo el título en la ficha de cada
//         protocolo (sigue en la base para tarjetas y buscador).
// true  → se vuelve a mostrar como antes.
export const DESCRIPCION_BAJO_TITULO = false;

// false → en los formularios HODOM se oculta el botón "Agregar HODOM", que
//         agrega al paciente al registro de hospitalizados (y puede egresarlo
//         de su cama). Los formularios se siguen llenando, descargando e imprimiendo.
// true  → botón visible como antes.
export const HODOM_AGREGAR_REGISTRO = false;

// true  → al guardar resultados en una cama (protocolo de insulina, NRS-2002) solo
//         se piden sala y cama: nombre y RUT no se muestran, no se imprimen ni se guardan.
// false → vuelven los campos Nombre y RUT, obligatorios para guardar, como antes.
export const PACIENTE_SOLO_UBICACION = true;
