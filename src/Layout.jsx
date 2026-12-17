import { PacienteGeneralProvider, permitePacienteGeneral } from '@/lib/PacienteGeneral';
import PacienteGeneralButton from '@/components/PacienteGeneralButton';
import ThemeToggle, { useThemeToggle } from '@/components/ThemeToggle';
import React, { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Home, Stethoscope, Briefcase, FileText, BookOpen } from 'lucide-react';
import { DOCUMENT_ROUTES, WORK_ROUTES } from '@/lib/workspaceCatalog';
import FloatingNewsButton from '@/components/news/FloatingNewsButton';

const TOPIC_PAGES = ['TopicDetail', 'Category'];
// Pestaña Trabajo inhabilitada temporalmente: la página sigue en /OperacionClinica. Poner true para mostrarla.
const WORK_TAB_ENABLED = false;
const LAST_TOPIC_KEY = 'salud_bulnes_last_topic_url';

// Campos donde se escribe texto: mientras uno tiene el foco, la barra inferior se esconde
// para no tapar lo que se está escribiendo.
const NON_TEXT_INPUTS = new Set(['button', 'checkbox', 'radio', 'range', 'color', 'file', 'submit', 'reset', 'image', 'hidden']);
const isTypingTarget = el => {
  if (!el || el === document.body) return false;
  if (el.isContentEditable || el.tagName === 'TEXTAREA') return true;
  return el.tagName === 'INPUT' && !NON_TEXT_INPUTS.has((el.type || 'text').toLowerCase());
};
function useTyping() {
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    // focusout se dispara antes de que el siguiente campo reciba el foco: se revisa en el siguiente tick.
    const update = () => window.setTimeout(() => setTyping(isTypingTarget(document.activeElement)), 0);
    document.addEventListener('focusin', update);
    document.addEventListener('focusout', update);
    return () => { document.removeEventListener('focusin', update); document.removeEventListener('focusout', update); };
  }, []);
  return typing;
}

// Con un modal abierto (p. ej. un editor) la barra inferior se esconde para no tapar
// sus botones ni el texto del final del formulario.
const OPEN_MODAL = '[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]';
function useModalOpen() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const update = () => setOpen(Boolean(document.querySelector(OPEN_MODAL)));
    const observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-state'] });
    update();
    return () => observer.disconnect();
  }, []);
  return open;
}

// Modo lectura: tras unos segundos sin movimiento la barra se retira para no tapar texto,
// y vuelve en cuanto el usuario se desplaza, mueve el mouse o toca la pantalla.
// Páginas que no tienen desplazamiento la mantienen siempre visible.
const READING_IDLE_MS = 2500;
function useReadingIdle(holdVisible) {
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    if (holdVisible) { setIdle(false); return undefined; }
    let timer;
    let lastX = -1; let lastY = -1;
    const scrollable = () => document.documentElement.scrollHeight > window.innerHeight + 120;
    const arm = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIdle(scrollable()), READING_IDLE_MS);
    };
    const wake = () => { setIdle(false); arm(); };
    const onPointerMove = (e) => {
      // Ignora micro-movimientos del mouse apoyado sobre la mesa.
      if (e.pointerType === 'mouse' && Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY) < 12) return;
      lastX = e.clientX; lastY = e.clientY;
      wake();
    };
    const opts = { passive: true, capture: true };
    window.addEventListener('scroll', wake, opts);
    window.addEventListener('wheel', wake, opts);
    window.addEventListener('touchstart', wake, opts);
    window.addEventListener('pointermove', onPointerMove, opts);
    window.addEventListener('keydown', wake, opts);
    arm();
    return () => {
      window.clearTimeout(timer);
      ['scroll', 'wheel', 'touchstart', 'keydown'].forEach(t => window.removeEventListener(t, wake, opts));
      window.removeEventListener('pointermove', onPointerMove, opts);
    };
  }, [holdVisible]);
  return idle;
}

export default function Layout({ children, currentPageName }) {
  const location = useLocation();
  const [lastTopicUrl, setLastTopicUrl] = useState(
    () => localStorage.getItem(LAST_TOPIC_KEY) || createPageUrl('Home')
  );

  useEffect(() => {
    if (TOPIC_PAGES.includes(currentPageName)) {
      const url = location.pathname + location.search;
      localStorage.setItem(LAST_TOPIC_KEY, url);
      setLastTopicUrl(url);
    }
  }, [location, currentPageName]);

  const isOnTopicPage = TOPIC_PAGES.includes(currentPageName);
  const typing = useTyping();
  const modalOpen = useModalOpen();
  const [navHovered, setNavHovered] = useState(false);
  const readingIdle = useReadingIdle(navHovered);
  const hideNav = typing || modalOpen || readingIdle;

  const navItems = [
    { name: 'Inicio', page: 'Home', icon: Home, to: createPageUrl('Home') },
    { name: 'Temas', page: null, icon: BookOpen, to: lastTopicUrl, active: isOnTopicPage },
    { name: 'Herramientas', page: 'AllCalculators', icon: Stethoscope, to: createPageUrl('AllCalculators') },
    // Trabajo y Documentos quedan marcadas también dentro de sus módulos (censo, receta, etc.).
    WORK_TAB_ENABLED && { name: 'Trabajo', page: 'OperacionClinica', icon: Briefcase, to: createPageUrl('OperacionClinica'),
      active: currentPageName === 'OperacionClinica' || WORK_ROUTES.includes(currentPageName) },
    { name: 'Documentos', page: 'Templates', icon: FileText, to: createPageUrl('Templates'),
      active: currentPageName === 'Templates' || DOCUMENT_ROUTES.includes(currentPageName) },
  ].filter(Boolean);

  const themeEnabled = ['Home', 'TopicDetail', 'Category', 'AllCalculators', 'ClinicalTools', 'OperacionClinica', 'RedDerivacion', 'Antibiograma', 'GestionCardiovascular'].includes(currentPageName);
  const theme = useThemeToggle(themeEnabled);

  // ?embed=1: el documento se muestra dentro de la vista previa de Varios documentos, sin navegación.
  if (new URLSearchParams(location.search).get('embed') === '1') {
    return <div className="min-h-screen bg-slate-50">{children}</div>;
  }

  return (
    <PacienteGeneralProvider enabled={permitePacienteGeneral(currentPageName, location.search)}>
    <div className="min-h-screen bg-slate-50">
      <PacienteGeneralButton />
      <nav
        aria-label="Navegación principal"
        onPointerEnter={() => setNavHovered(true)}
        onPointerLeave={() => setNavHovered(false)}
        aria-hidden={hideNav || undefined}
        inert={hideNav ? '' : undefined}
        className={`fixed left-2 top-1/2 z-[60] hidden -translate-y-1/2 flex-col items-center gap-1 rounded-full border border-white/45 bg-white/60 p-1.5 shadow-[0_18px_45px_rgba(15,23,42,0.16)] backdrop-blur-2xl transition-[transform,opacity] duration-300 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] supports-[backdrop-filter]:bg-white/45 motion-reduce:transition-none md:flex print:hidden ${hideNav ? 'pointer-events-none -translate-x-[calc(100%+1.5rem)] opacity-0' : ''}`}
      >
        {navItems.map((item) => {
          const isActive = item.active ?? currentPageName === item.page;
          const Icon = item.icon;
          return (
            <Link
              key={item.name}
              to={item.to}
              aria-label={item.name}
              title={item.name}
              className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold transition ${
                isActive
                  ? 'bg-white/90 text-blue-700 shadow-sm shadow-slate-900/10'
                  : 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
              }`}
            >
              <Icon className="h-4 w-4" />
            </Link>
          );
        })}
        {themeEnabled && <ThemeToggle {...theme} />}
      </nav>

      {/* Mobile bottom navigation */}
      <nav aria-hidden={hideNav || undefined} inert={hideNav ? '' : undefined} className={`mobile-bottom-nav md:hidden print:hidden fixed bottom-0 left-0 right-0 bg-white/95 border-t border-slate-200 z-50 px-2 backdrop-blur-xl transition-transform duration-300 [transition-timing-function:cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${hideNav ? 'pointer-events-none translate-y-full' : ''}`}>
        <div className="flex justify-around gap-1">
          {navItems.map((item) => {
            const isActive = item.active ?? currentPageName === item.page;
            return (
              <Link
                key={item.name}
                to={item.to}
                className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl px-2 py-1.5 transition-all ${
                  isActive
                    ? 'text-blue-600 bg-blue-50'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <item.icon className="h-5 w-5 shrink-0" />
                <span className="max-w-full truncate text-[11px] font-medium leading-tight">{item.name}</span>
              </Link>
            );
          })}
          {themeEnabled && <ThemeToggle {...theme} mobile />}
        </div>
      </nav>


      {/* Content with bottom padding for mobile nav */}
      <main className="mobile-bottom-content md:pb-24">
        {children}
      </main>
      {/* Acceso flotante a las novedades. */}
      <div className="fixed bottom-20 right-3 z-40 flex items-center gap-2 md:bottom-5 md:right-5 print:hidden">
        <FloatingNewsButton currentPageName={currentPageName} inline />
      </div>
    </div>
    </PacienteGeneralProvider>
  );
}
