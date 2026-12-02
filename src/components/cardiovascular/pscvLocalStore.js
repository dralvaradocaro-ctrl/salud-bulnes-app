import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

// Modo local del panel PSCV: mientras el espacio compartido (Supabase) no esté activo o no haya sesión del
// equipo, los registros se guardan en este navegador (localStorage) y los archivos de reuniones en IndexedDB.
// Mismo formato que pscv_workspace_items, para poder migrarlos después.

const KEY = 'pscv_local_items_v1';
const read = () => { try { const value = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(value) ? value : []; } catch { return []; } };
const write = items => { localStorage.setItem(KEY, JSON.stringify(items)); window.dispatchEvent(new Event('pscv-local-change')); };
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);

export function useLocalItems() {
  const [items, setItems] = useState(read);
  useEffect(() => {
    const sync = () => setItems(read());
    window.addEventListener('pscv-local-change', sync);
    window.addEventListener('storage', sync);
    return () => { window.removeEventListener('pscv-local-change', sync); window.removeEventListener('storage', sync); };
  }, []);
  const save = async ({ id, version, ...item }) => {
    const all = read();
    const now = new Date().toISOString();
    if (!id) {
      const created = { details: '', category: '', url: '', reference_id: '', done: false, archived: false, item_date: null, item_time: null, ...item, id: uuid(), version: 1, created_at: now, updated_at: now };
      write([...all, created]);
      return created.id;
    }
    const current = all.find(entry => entry.id === id);
    if (!current) throw new Error('El registro ya no existe en este equipo.');
    if (version !== undefined && current.version !== version) throw new Error('Este registro cambió en otra pestaña. Vuelve a abrirlo.');
    write(all.map(entry => (entry.id === id ? { ...entry, ...item, version: entry.version + 1, updated_at: now } : entry)));
    return id;
  };
  return { items, save };
}

// ── Archivos de reuniones ────────────────────────────────────────────────────
const isImage = path => /\.(jpe?g|png|webp|heic|gif)$/i.test(path);
const displayName = path => path.split('/').pop().replace(/^\d+-/, '');

function openDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('pscv-files', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('files', { keyPath: 'path' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
const tx = async (mode, run) => {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const store = db.transaction('files', mode).objectStore('files');
    const request = run(store);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

export const localFiles = {
  async list(prefix) {
    const all = await tx('readonly', store => store.getAll());
    return all.filter(file => file.path.startsWith(`${prefix}/`)).sort((a, b) => a.path.localeCompare(b.path))
      .map(file => ({ path: file.path, name: displayName(file.path), url: URL.createObjectURL(file.blob), image: isImage(file.path) }));
  },
  async upload(path, file) { await tx('readwrite', store => store.put({ path, blob: file })); },
  async remove(path) { await tx('readwrite', store => store.delete(path)); },
};

const BUCKET = 'pscv-files';
export const sharedFiles = {
  async list(prefix) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { sortBy: { column: 'created_at', order: 'asc' } });
    if (error) throw error;
    const paths = (data || []).filter(file => file.name !== '.emptyFolderPlaceholder').map(file => `${prefix}/${file.name}`);
    const { data: signed } = paths.length ? await supabase.storage.from(BUCKET).createSignedUrls(paths, 3600) : { data: [] };
    return paths.map((path, i) => ({ path, name: displayName(path), url: signed?.[i]?.signedUrl, image: isImage(path) }));
  },
  async upload(path, file) { const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type }); if (error) throw error; },
  async remove(path) { const { error } = await supabase.storage.from(BUCKET).remove([path]); if (error) throw error; },
};
