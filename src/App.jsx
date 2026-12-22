import { useState, useMemo, useEffect, useRef } from 'react';
import {
  LayoutDashboard, Users, Sparkles, Scan, BookOpen, Settings, Search, CheckCircle2, Circle, AlertTriangle, ArrowRight,
  Zap, Flame, Droplets, Wind, Leaf, Snowflake, Mountain, RotateCcw, Star, Ticket, Swords,
  Gem, Info, Check, Upload, Camera, Keyboard, RefreshCw, Bell, Image as ImageIcon, ShieldCheck
} from 'lucide-react';
import {
  CHARACTERS, charMap, recommendTeams, PIECES, MAIN_STATS, SUB_STATS, SETS, isPercent,
  evaluate, rankOwners, parseArtifact, mapEnka, autoChecklist, setCounts, withPiece, equippedBy
} from './logic.js';
import { TIER_CLASS } from './tiers.js';
import CharacterAvatar from './CharacterAvatar.jsx';
import Gear from './Gear.jsx';
import TeamCard, { ArtifactMark, gearText } from './TeamCard.jsx';
import { useUpdate, UpdateBanner, UpdateSettings } from './Update.jsx';
import { loadImage, readGallery } from './gallery.js';
import guides from './builds.json' with { type: 'json' };
import BuildDetails from './BuildDetails.jsx';
import MyTeams from './MyTeams.jsx';
import Alerts from './Alerts.jsx';
import { allAlerts } from './alerts.js';
import Wishes from './Wishes.jsx';
import { mergeWishes, newestIds, wishStats } from './wishes.js';
import Banners from './Banners.jsx';

// --- CONFIGURACIÓN DE ELEMENTOS ---
const ELEMENTS = {
  Dendro: {
    name: 'Dendro',
    color: 'text-emerald-400',
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-500/40',
    glow: 'shadow-emerald-500/20',
    icon: Leaf
  },
  Hydro: {
    name: 'Hydro',
    color: 'text-sky-400',
    bg: 'bg-sky-500/15',
    border: 'border-sky-500/40',
    glow: 'shadow-sky-500/20',
    icon: Droplets
  },
  Pyro: {
    name: 'Pyro',
    color: 'text-orange-400',
    bg: 'bg-orange-500/15',
    border: 'border-orange-500/40',
    glow: 'shadow-orange-500/20',
    icon: Flame
  },
  Electro: {
    name: 'Electro',
    color: 'text-purple-400',
    bg: 'bg-purple-500/15',
    border: 'border-purple-500/40',
    glow: 'shadow-purple-500/20',
    icon: Zap
  },
  Anemo: {
    name: 'Anemo',
    color: 'text-teal-300',
    bg: 'bg-teal-400/15',
    border: 'border-teal-400/40',
    glow: 'shadow-teal-400/20',
    icon: Wind
  },
  Cryo: {
    name: 'Cryo',
    color: 'text-cyan-200',
    bg: 'bg-cyan-300/15',
    border: 'border-cyan-300/40',
    glow: 'shadow-cyan-300/20',
    icon: Snowflake
  },
  Geo: {
    name: 'Geo',
    color: 'text-amber-400',
    bg: 'bg-amber-500/15',
    border: 'border-amber-500/40',
    glow: 'shadow-amber-500/20',
    icon: Mountain
  }
};

const GUIDED = CHARACTERS.filter((c) => c.guide);
const INITIAL_ROSTER = ['traveler'];
const EMPTY_ARTIFACT = {
  set: 'Emblema del Destino', piece: 'Cáliz', mainStat: 'Bono Daño Electro',
  substats: [{ name: 'Prob. CRIT', value: 10.1 }, { name: 'Daño CRIT', value: 19.4 }, { name: 'Recarga de Energía', value: 11 }, { name: 'ATQ%', value: 5.3 }]
};
const fourSubs = (a) => ({ ...a, substats: [0, 1, 2, 3].map((i) => a.substats[i] ?? { name: '', value: '' }) });
const IDEAL_LABELS = { cr: ['Prob. CRIT', '%'], cd: ['Daño CRIT', '%'], er: ['Recarga', '%'], em: ['Maestría', ''], hp: ['Vida', ''], atk: ['ATQ', ''], def: ['DEF', ''] };

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Estado que se conserva al cerrar la app
function useStored(key, initial) {
  const [value, setValue] = useState(() => {
    try { return JSON.parse(localStorage.getItem(key)) ?? initial; } catch { return initial; }
  });
  useEffect(() => localStorage.setItem(key, JSON.stringify(value)), [key, value]);
  return [value, setValue];
}

function ElementBadge({ element, size = 'sm' }) {
  const el = ELEMENTS[element];
  if (!el) return <span className="text-[11px] text-slate-400">Varios elementos</span>;
  const Icon = el.icon;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border ${el.bg} ${el.border} ${el.color} ${size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs'} font-medium`}>
      <Icon className={size === 'xs' ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
      {el.name}
    </span>
  );
}

const KEY_NAMES = { ' ': 'Space', '+': 'Plus', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right' };

export default function App() {
  const latest = useRef({});
  const [activeTab, setActiveTab] = useState('overview');
  const [storedIds, setOwnedIds] = useStored('roster', INITIAL_ROSTER);
  // La versión 1.0 guardaba dos Viajeros por separado
  const ownedIds = useMemo(() => [...new Set(storedIds.map((id) => (id.startsWith('traveler') ? 'traveler' : id)))].filter((id) => charMap[id]), [storedIds]);
  const [account, setAccount] = useStored('account', null); // { uid, nickname, when }
  // Equipamiento de cada personaje, separado por cuenta. Hasta la 1.9 iba dentro de account y cada sincronización borraba lo anterior
  const [allBuilds, setAllBuilds] = useStored('builds', account?.builds ? { [account.uid]: account.builds } : {});
  const builds = allBuilds[account?.uid ?? ''] ?? {};
  const setBuilds = (change) => { const uid = latest.current.account?.uid ?? ''; setAllBuilds((all) => ({ ...all, [uid]: change(all[uid] ?? {}) })); };
  const [gearCharId, setGearCharId] = useState(null);
  const [uidInput, setUidInput] = useState(account?.uid ?? '');
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef();

  const [captureHotkey, setCaptureHotkey] = useStored('hotkey', '.');
  const [hotkeyEnabled, setHotkeyEnabled] = useStored('hotkeyEnabled', true);
  const [autoSync, setAutoSync] = useStored('autoSync', false);
  const [isListeningHotkey, setIsListeningHotkey] = useState(false);
  const [gameActive, setGameActive] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [galleryReads, setGalleryReads] = useState(0);
  const [elementFilter, setElementFilter] = useState('Todos');
  const [expandedTeamId, setExpandedTeamId] = useState(null);
  const update = useUpdate();
  const [teamCharId, setTeamCharId] = useState('');
  const [teamView, setTeamView] = useState('all');
  const [teamSort, setTeamSort] = useStored('teamOrder', 'sources');
  const [teamLimit, setTeamLimit] = useState(20);
  const [myTeams, setMyTeams] = useStored('myTeams', []); // [{ id, name, members }]
  const [wishes, setWishes] = useStored('wishes', {}); // { [uid]: { items, offset } }
  const [importing, setImporting] = useState(false);
  const [wishProgress, setWishProgress] = useState(null);
  const [guideSearch, setGuideSearch] = useState('');
  const [selectedGuideCharId, setSelectedGuideCharId] = useState('raiden');
  const [checklists, setChecklists] = useStored('checklists', {});

  const fileInputRef = useRef(null);
  const [previewImage, setPreviewImage] = useState(null);
  const [isScanning, setIsScanning] = useState(false);
  const [warnings, setWarnings] = useState([]);
  const [evalCharId, setEvalCharId] = useState('raiden');
  const [evalArtifact, setEvalArtifact] = useState(EMPTY_ARTIFACT);

  const showToast = (message, type = 'success') => {
    setToast({ message, type });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  };

  const handleSyncUid = async () => {
    setSyncing(true);
    const uid = uidInput.trim();
    const res = await window.teyvat.fetchUid(uid);
    setSyncing(false);
    if (res.error) return showToast(res.error, 'error');
    const { nickname, builds: read } = mapEnka(res.data);
    const ids = Object.keys(read);
    setAccount({ uid, nickname, when: Date.now() });
    // Se suman a los que ya había; lo añadido sin UID pasa a la primera cuenta que se sincronice
    setAllBuilds(({ '': loose, ...all }) => ({ ...all, [uid]: { ...loose, ...all[uid], ...read } }));
    if (!ids.length) return showToast('Encontré tu cuenta, pero tu vitrina está vacía u oculta. En el juego, pon personajes en tu perfil y activa "Mostrar detalles de personajes".', 'error');
    setOwnedIds((prev) => [...new Set([...prev, ...ids])]);
    showToast(`Hola, ${nickname}. Personajes leídos de tu vitrina: ${ids.length}. Cámbialos en el juego y repite para añadir más.`);
  };

  // Guarda una pieza en su personaje y devuelve el texto para avisar
  const savePiece = (id, art) => {
    setBuilds((b) => withPiece(b, id, art));
    setOwnedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    const n = new Set([...(latest.current.builds[id]?.artifacts ?? []).map((a) => a.piece), art.piece]).size;
    return `Guardado: ${art.piece} de ${charMap[id].name} (${n} de 5).`;
  };

  // Recibe el resultado del lector (tecla global, botón, pegar o subir imagen)
  const handleScan = async (res, fromGame = false) => {
    setIsScanning(false);
    if (res.image) setPreviewImage(res.image);
    const art = res.error ? null : parseArtifact(res.lines);
    if (!art && !res.error) {
      try {
        const read = await readGallery(res.lines, await createImageBitmap(await loadImage(res.image)), res.ocrWidth);
        if (read) {
          const { ownedIds: before, builds: known } = latest.current;
          const added = read.owned.filter((id) => !before.includes(id));
          // Los leídos de tu perfil son tuyos seguro: esos no se quitan
          const removed = read.missing.filter((id) => before.includes(id) && !known[id]);
          setOwnedIds((prev) => [...new Set([...prev, ...read.owned])].filter((id) => !removed.includes(id)));
          setPreviewImage(null);
          setElementFilter('Todos');
          setGalleryReads((n) => n + 1);
          setSearchQuery('');
          setActiveTab('roster');
          const text = `Tienes ${read.owned.length} de los personajes que se ven: ${added.length ? `${added.length} nuevos en tu roster` : 'ya estaban todos marcados'}.${removed.length ? ` Quité ${removed.length} que no tienes.` : ''}`;
          showToast(text);
          if (fromGame) window.teyvat.showOverlay({ roster: text, ids: added });
          return;
        }
      } catch { /* si la imagen no se puede analizar, se avisa abajo como siempre */ }
    }
    if (!art) {
      const error = res.error ?? 'No encontré un artefacto ni la galería de personajes en la imagen. Para un artefacto, abre sus detalles y que se vean las 4 substats.';
      setWarnings([error]);
      showToast(error, 'error');
      if (fromGame) window.teyvat.showOverlay({ error });
      return;
    }
    const owners = rankOwners(art, ownedIds).slice(0, 3);
    const adding = latest.current.activeTab === 'gear', wearer = equippedBy(res.lines) ?? (adding ? latest.current.gearId : null);
    // Si no se leyó bien el tipo, la stat principal o el set, no se guarda sola: se revisa a mano
    const doubt = art.warnings.some((w) => !w.startsWith('Leí'));
    const saved = wearer && !doubt ? savePiece(wearer, art) : null;
    setWarnings(art.warnings);
    if (saved && adding) setGearCharId(wearer);
    else {
      setActiveTab('evaluator');
      setEvalArtifact(fourSubs(art));
      if (wearer ?? owners[0]) setEvalCharId(wearer ?? owners[0].id);
    }
    showToast(saved ?? (adding ? 'Revisa los datos y pulsa Guardar.' : `Artefacto leído: ${art.substats.length} substats detectadas.`), adding && !saved ? 'error' : 'success');
    if (fromGame) window.teyvat.showOverlay({ ...art, cv: evaluate(art, null).cv, owners: saved ? [{ ...charMap[wearer], ...evaluate(art, charMap[wearer]) }] : owners, saved });
  };

  const scanBlob = async (blob) => {
    if (!['roster', 'gear'].includes(latest.current.activeTab)) setActiveTab('evaluator');
    setIsScanning(true);
    const image = URL.createObjectURL(blob);
    setPreviewImage(image);
    try {
      // Se convierte a PNG y se amplía: el lector falla con letra pequeña
      const bmp = await createImageBitmap(blob);
      const k = bmp.width < 2600 ? 2 : 1;
      const canvas = new OffscreenCanvas(bmp.width * k, bmp.height * k);
      canvas.getContext('2d').drawImage(bmp, 0, 0, canvas.width, canvas.height);
      const png = await canvas.convertToBlob({ type: 'image/png' });
      await latest.current.handleScan({ ...(await window.teyvat.readImage(await png.arrayBuffer())), image, ocrWidth: canvas.width });
    } catch {
      handleScan({ error: 'No se pudo abrir esa imagen.' });
    }
  };

  const importWishes = async () => {
    setImporting(true);
    setWishProgress(null);
    try {
      const res = await window.teyvat.importWishes(newestIds(wishes));
      if (res.error) return res;
      setWishes((w) => mergeWishes(w, res));
      return { uid: res.uid, added: res.items.length };
    } finally { setImporting(false); }
  };

  const handleCaptureButton = async () => {
    setIsScanning(true);
    handleScan(await window.teyvat.capture());
  };

  // Los avisos externos usan siempre la versión actual de estas funciones
  const gearId = ownedIds.includes(gearCharId) ? gearCharId : ownedIds[0];
  latest.current = { handleScan, scanBlob, handleSyncUid, account, builds, ownedIds, activeTab, gearId };
  useEffect(() => {
    const offCapture = window.teyvat.onCapture((res) => latest.current.handleScan(res, true));
    const offWishes = window.teyvat.onWishesProgress(setWishProgress);
    const offGame = window.teyvat.onGame(({ active, ok }) => {
      setGameActive(active);
      if (!ok) showToast('Otro programa está usando tu tecla de captura. Elige otra en Ajustes.', 'error');
    });
    const paste = (e) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
      if (item) latest.current.scanBlob(item.getAsFile());
    };
    window.addEventListener('paste', paste);
    if (autoSync && account?.uid) latest.current.handleSyncUid();
    return () => { offCapture(); offWishes(); offGame(); window.removeEventListener('paste', paste); };
  }, []);

  useEffect(() => { window.teyvat.setHotkey(captureHotkey, hotkeyEnabled); }, [captureHotkey, hotkeyEnabled]);

  useEffect(() => {
    if (!isListeningHotkey) return;
    const handleKey = async (e) => {
      if (['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'Dead'].includes(e.key)) return;
      e.preventDefault();
      setIsListeningHotkey(false);
      if (e.key === 'Escape') return;
      const key = KEY_NAMES[e.key] ?? (e.key.length === 1 ? e.key.toUpperCase() : e.key);
      if (await window.teyvat.setHotkey(key, hotkeyEnabled)) {
        setCaptureHotkey(key);
        showToast(`Nueva tecla de captura: ${key}`);
      } else showToast(`Windows no permite usar "${key}". Prueba otra, por ejemplo F8.`, 'error');
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isListeningHotkey, hotkeyEnabled]);

  const bestTeams = useMemo(() => recommendTeams(ownedIds), [ownedIds]);
  const analyzedTeams = useMemo(() => recommendTeams(ownedIds, teamCharId || null, { sort: teamSort, builds, limit: teamLimit }), [ownedIds, teamCharId, teamSort, teamLimit, allBuilds, account]);
  const bestTeam = bestTeams.full[0];
  const teamGroups = [
    ['full', 'Ya puedes armarlos', analyzedTeams.full, 'text-emerald-400'],
    ['near', 'Te falta 1 personaje', analyzedTeams.near, 'text-amber-300'],
    ...(teamCharId ? [['far', 'Te faltan 2 o más', analyzedTeams.far, 'text-rose-300']] : [])
  ];

  const filteredRoster = useMemo(() => {
    return CHARACTERS
      .filter((c) => plain(c.name).includes(plain(searchQuery)) && (elementFilter === 'Todos' || c.element === elementFilter))
      .sort((a, b) => ownedIds.includes(b.id) - ownedIds.includes(a.id));
    // El orden solo se recalcula al filtrar o leer la galería, para que las tarjetas no salten al marcarlas
  }, [searchQuery, elementFilter, activeTab, galleryReads]);

  const alerts = useMemo(() => allAlerts({ builds, ownedIds, guides, teams: myTeams }), [allBuilds, account, ownedIds, myTeams]);
  const alertCount = alerts.filter((a) => a.kind !== 'sin-datos').length;
  const reviewAlert = (alert) => {
    const id = alert.charId ?? alert.charIds?.[0];
    if (id) { setEvalCharId(id); setGearCharId(id); setSelectedGuideCharId(id); }
    setWarnings([]);
    setPreviewImage(null);
    if (alert.artifact) setEvalArtifact(fourSubs(alert.artifact));
    setActiveTab(alert.action);
  };
  const openGear = (id) => { setGearCharId(id); setWarnings([]); setActiveTab('gear'); };
  // Tiradas acumuladas, solo si el historial importado permite saberlas
  const pity = useMemo(() => {
    const mine = wishes[account?.uid] ?? (account ? null : Object.values(wishes)[0]);
    if (!mine) return null;
    const of = (id) => { const b = wishStats(mine).banners.find((x) => x.id === id); return b.known5 ? { pity: b.pity5, guaranteed: b.guaranteed } : null; };
    return { character: of('301'), weapon: of('302') };
  }, [wishes, account]);
  const evalChar = charMap[evalCharId];
  const evaluation = useMemo(() => evaluate(evalArtifact, evalChar), [evalArtifact, evalChar]);
  const owners = useMemo(() => rankOwners(evalArtifact, ownedIds).slice(0, 4), [evalArtifact, ownedIds]);

  const selectedGuideChar = charMap[selectedGuideCharId];
  const guide = selectedGuideChar.guide;
  const detail = guides[selectedGuideCharId];
  const guideBuild = builds[selectedGuideCharId];
  const currentChecklist = { ...autoChecklist(selectedGuideCharId, guideBuild), ...(guideBuild && { level: guideBuild.level >= detail.level.goal }), ...checklists[selectedGuideCharId] };
  const toggleChecklist = (key) =>
    setChecklists((prev) => ({ ...prev, [selectedGuideCharId]: { ...prev[selectedGuideCharId], [key]: !currentChecklist[key] } }));
  const toggleCharacter = (id) => setOwnedIds(ownedIds.includes(id) ? ownedIds.filter((x) => x !== id) : [...ownedIds, id]);
  const setSub = (i, patch) => setEvalArtifact((a) => ({ ...a, substats: a.substats.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));

  const navItems = [
    { id: 'overview', label: 'Inicio / Resumen', icon: LayoutDashboard },
    { id: 'roster', label: 'Mi Roster', icon: Users, badge: ownedIds.length },
    { id: 'teams', label: 'Equipos Recomendados', icon: Sparkles, badge: bestTeams.total.toLocaleString('es') },
    { id: 'myteams', label: 'Mis Teams', icon: Swords, badge: myTeams.length || undefined },
    { id: 'gear', label: 'Mis Artefactos', icon: Gem, badge: `${ownedIds.filter((id) => builds[id]?.artifacts.length === 5).length}/${ownedIds.length}` },
    { id: 'alerts', label: 'Alertas', icon: Bell, badge: alertCount || undefined },
    { id: 'evaluator', label: 'Evaluador & Escáner', icon: Scan },
    { id: 'guides', label: 'Guía de Builds', icon: BookOpen },
    { id: 'banners', label: 'Banners', icon: Star },
    { id: 'wishes', label: 'Mis Deseos', icon: Ticket },
    { id: 'settings', label: 'Ajustes', icon: Settings }
  ];

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col lg:flex-row font-sans selection:bg-amber-400/30">
      {/* Notificación flotante */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border shadow-2xl text-sm font-medium backdrop-blur-xl ${
            toast.type === 'error'
              ? 'bg-rose-950/90 border-rose-500/50 text-rose-200'
              : 'bg-slate-900/95 border-amber-400/50 text-amber-200'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          )}
          {toast.message}
        </div>
      )}

      {/* --- BARRA LATERAL IZQUIERDA (PC) --- */}
      <aside className="w-full lg:w-64 lg:fixed lg:inset-y-0 lg:left-0 bg-[#0d1322] border-b lg:border-b-0 lg:border-r border-slate-800/80 flex flex-col z-30">
        {/* Logo */}
        <div className="p-5 flex items-center gap-3 border-b border-slate-800/80">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 via-amber-500 to-orange-500 flex items-center justify-center shadow-lg shadow-amber-500/20">
            <span className="font-black text-slate-950" aria-hidden="true">TF</span>
          </div>
          <div>
            <h1 className="font-bold text-base tracking-tight text-white leading-none">
              TF Genshin Checker
            </h1>
            <p className="text-[11px] text-sky-400 mt-1">Versión beta</p>
          </div>
        </div>

        {/* Navegación */}
        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto lg:overflow-x-visible lg:overflow-y-auto flex-1 min-h-0">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-amber-400/20 to-sky-400/10 text-amber-300 border border-amber-400/40'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/50 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                      active ? 'bg-amber-400/20 text-amber-300' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Estado rápido inferior */}
        <div className="hidden lg:block p-4 border-t border-slate-800/80 space-y-2.5 bg-slate-950/30">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">UID Activo</span>
            <span className={`${account ? 'text-emerald-400' : 'text-slate-500'} font-semibold flex items-center gap-1`}>
              <span className="w-1.5 h-1.5 rounded-full bg-current" />
              {account?.uid ?? 'Sin conectar'}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-400">Atajo Captura</span>
            <kbd className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-amber-300 font-mono text-[11px]">
              {captureHotkey}
            </kbd>
          </div>
        </div>
      </aside>

      {/* --- CONTENIDO DERECHO --- */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Barra Superior */}
        <header className="sticky top-0 z-20 backdrop-blur-xl bg-[#090d16]/85 border-b border-slate-800/80 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          {/* Sync UID */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-slate-900/90 border border-slate-700/80 rounded-xl p-1 pl-3 w-full sm:w-auto">
              <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">UID</span>
              <input
                type="text"
                value={uidInput}
                onChange={(e) => setUidInput(e.target.value)}
                placeholder="Tu UID"
                aria-label="UID de Genshin"
                inputMode="numeric"
                onKeyDown={(e) => e.key === 'Enter' && handleSyncUid()}
                className="bg-transparent text-sm text-white font-mono w-32 focus:outline-none"
              />
              <button
                onClick={handleSyncUid}
                disabled={syncing}
                className="flex items-center gap-1.5 bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-300 text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Buscando...' : 'Sincronizar UID'}
              </button>
            </div>
            <span className="text-[11px] text-slate-400">
              {gameActive ? 'Genshin detectado' : account ? `${account.nickname} • ${new Date(account.when).toLocaleDateString('es')}` : 'Lee solo tu perfil público'}
            </span>
          </div>

          {/* Botón de Captura Configurable */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleCaptureButton}
              disabled={isScanning}
              title="Minimiza esta ventana un instante y lee lo que haya en pantalla"
              className="flex items-center gap-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-bold text-xs px-4 py-2 rounded-xl shadow-lg shadow-amber-500/15 transition-all"
            >
              <Camera className="w-4 h-4" />
              Capturar pantalla
              <kbd className="px-1.5 py-0.5 rounded bg-slate-950/20 text-slate-950 font-mono text-[11px]">
                {captureHotkey}
              </kbd>
            </button>
            <button
              onClick={() => setActiveTab('settings')}
              className="p-2 rounded-xl bg-slate-900 border border-slate-700 text-slate-300 hover:text-amber-300 hover:border-amber-400/50 transition-colors"
              title="Cambiar tecla de captura"
            >
              <Keyboard className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Área Principal */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          <UpdateBanner update={update} />
          {/* === PESTAÑA 1: INICIO / RESUMEN === */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white">Panel General</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Resumen de tu cuenta, equipos listos para usar y alertas de artefactos por optimizar.
                </p>
              </div>

              {/* Tarjetas de Estado */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400">Personajes en tu Roster</p>
                    <p className="text-3xl font-black text-white mt-1">{ownedIds.length}</p>
                    <p className="text-[11px] text-emerald-400 mt-1">de {CHARACTERS.length} disponibles</p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center">
                    <Users className="w-5 h-5 text-sky-400" />
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400">Equipos Completos</p>
                    <p className="text-3xl font-black text-white mt-1">{bestTeams.total.toLocaleString('es')}</p>
                    <p className="text-[11px] text-amber-300 mt-1">combinaciones posibles</p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center">
                    <Sparkles className="w-5 h-5 text-amber-400" />
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400">Alertas</p>
                    <p className="text-3xl font-black text-rose-400 mt-1">{alertCount}</p>
                    <p className="text-[11px] text-slate-400 mt-1">{Object.keys(builds).length ? 'mejoras detectadas' : 'añade tus artefactos para verlas'}</p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
                    <Bell className="w-5 h-5 text-rose-400" />
                  </div>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
                  <div>
                    <p className="text-xs text-slate-400">Atajo de Captura</p>
                    <p className="text-2xl font-black text-amber-300 mt-1 font-mono">[ {captureHotkey} ]</p>
                    <button
                      onClick={() => setActiveTab('settings')}
                      className="text-[11px] text-sky-400 hover:underline mt-1"
                    >
                      Cambiar tecla
                    </button>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center">
                    <Camera className="w-5 h-5 text-emerald-400" />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                {/* Alertas de Mejora Rápida */}
                <div className="xl:col-span-7 bg-slate-900/75 border border-slate-800 rounded-2xl p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-white flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      Alertas de Mejora Rápida
                    </h3>
                    <span className="text-[11px] text-slate-400">Revisión automática</span>
                  </div>

                  <div className="space-y-3">
                    {!alertCount && (
                      <p className="text-sm text-slate-400">
                        {Object.keys(builds).length
                          ? 'No hay nada urgente por mejorar en lo que has añadido.'
                          : 'Escribe tu UID arriba y pulsa Sincronizar, o añade tus artefactos con capturas en Mis Artefactos.'}
                      </p>
                    )}
                    {alerts.filter((a) => a.charId).slice(0, 5).map((alert) => (
                      <div
                        key={alert.id}
                        className={`rounded-xl p-4 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          alert.severity === 'grave'
                            ? 'bg-rose-500/10 border-rose-500/30'
                            : 'bg-amber-500/10 border-amber-500/30'
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-white">{charMap[alert.charId].name}</span>
                            <span className="text-xs text-rose-300 font-medium">{alert.title}</span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1">{alert.detail}</p>
                        </div>
                        <button
                          onClick={() => reviewAlert(alert)}
                          className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300 px-3 py-2 rounded-lg whitespace-nowrap self-start sm:self-auto"
                        >
                          Revisar
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {alertCount > 0 && <button onClick={() => setActiveTab('alerts')} className="text-xs font-bold text-sky-400 hover:underline">Ver todas las alertas ({alertCount})</button>}
                  </div>
                </div>

                {/* Vista previa del mejor equipo */}
                <div className="xl:col-span-5 bg-slate-900/75 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-bold text-white flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        Tu Mejor Equipo Actual
                      </h3>
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40">
                        {bestTeam ? `${bestTeam.sources.length} ${bestTeam.sources.length > 1 ? 'páginas' : 'página'}` : '—'}
                      </span>
                    </div>

                    {bestTeam ? (
                      <div className="space-y-3">
                        <div>
                          <p className="text-xs text-sky-400">El más recomendado con tu roster: {bestTeam.sources.map((s) => s.site).join(', ')}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {bestTeam.members.map((mId) => (
                            <div
                              key={mId}
                              className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-800/80 border border-slate-700"
                            >
                              <CharacterAvatar character={charMap[mId]} size="xs" rounded="rounded-lg" />
                              <span className="text-xs text-white font-medium">{charMap[mId]?.name}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-slate-400">
                        Marca más personajes en Mi Roster para desbloquear recomendaciones de equipos completos.
                      </p>
                    )}
                  </div>

                  <button
                    onClick={() => setActiveTab('teams')}
                    className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-amber-300 py-2.5 rounded-xl transition-colors"
                  >
                    Ver todos los equipos
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* === PESTAÑA 2: MI ROSTER === */}
          {activeTab === 'roster' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold text-white">Mi Roster</h2>
                  <p className="text-sm text-slate-400 mt-1">
                    Marca los personajes que tienes para actualizar automáticamente tus equipos recomendados.
                  </p>
                  <p className="text-sm text-slate-400 mt-1">
                    Más rápido: abre la Galería de personajes en el juego y pulsa <b className="text-amber-300">{captureHotkey}</b>, o pega aquí la captura con Ctrl+V. Baja la lista y repite hasta que salgan todos.
                  </p>
                  <p className="text-xs text-slate-400 mt-2"><ArtifactMark known /> Artefactos añadidos. <ArtifactMark /> Lo tienes, pero sus artefactos no se han leído. <button onClick={() => setActiveTab('gear')} className="text-sky-400 hover:underline">Añadirlos</button></p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer focus-within:ring-2 focus-within:ring-white">
                    <Upload className="w-4 h-4" /> {isScanning ? 'Leyendo...' : 'Subir captura de la galería'}
                    <input type="file" accept="image/*" multiple disabled={isScanning} className="sr-only" onChange={async (e) => {
                      const files = [...e.target.files];
                      e.target.value = '';
                      for (const f of files) await latest.current.scanBlob(f);
                    }} />
                  </label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar personaje..."
                      aria-label="Buscar personaje"
                      className="bg-slate-900 border border-slate-700 rounded-xl pl-9 pr-3 py-2 text-xs text-white focus:outline-none focus:border-amber-400/60"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {['Todos', ...Object.keys(ELEMENTS)].map((el) => (
                  <button
                    key={el}
                    onClick={() => setElementFilter(el)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      elementFilter === el
                        ? 'bg-amber-400/20 border-amber-400/60 text-amber-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {el}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3">
                {filteredRoster.map((ch) => {
                  const isOwned = ownedIds.includes(ch.id);
                  return (
                    <button
                      key={ch.id}
                      onClick={() => toggleCharacter(ch.id)}
                      aria-pressed={isOwned}
                      className={`p-3.5 rounded-2xl border text-left space-y-3 transition-all ${
                        isOwned
                          ? 'bg-slate-900/90 border-emerald-500/40 shadow-lg shadow-emerald-500/5'
                          : 'bg-slate-950/60 border-slate-800 opacity-70 hover:opacity-100'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <CharacterAvatar character={ch} size="md" rounded="rounded-2xl" />
                        {isOwned ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                        ) : (
                          <Circle className="w-5 h-5 text-slate-600 shrink-0" />
                        )}
                      </div>
                      <div className="space-y-1">
                        <ElementBadge element={ch.element} size="xs" />
                        <p className="font-bold text-sm text-white truncate pt-0.5">{ch.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">{ch.weapon}</p>
                        {isOwned && <p className="text-[11px] text-slate-300"><ArtifactMark known={!!builds[ch.id]?.artifacts.length} /> {gearText(builds[ch.id]) ?? (builds[ch.id]?.artifacts.length ? `${builds[ch.id].artifacts.length} de 5 artefactos` : 'Artefactos sin leer')}</p>}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* === PESTAÑA 3: EQUIPOS RECOMENDADOS === */}
          {activeTab === 'teams' && (
            <div className="space-y-6">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="max-w-2xl">
                  <h2 className="text-2xl font-bold text-white">Equipos Recomendados</h2>
                  <p className="text-sm text-slate-400 mt-1">
                    Equipos recopilados de Prydwen, KQM, Genshin-Builds, Genshin.gg y Gwisted. Debajo de cada uno verás qué páginas lo recomiendan y, si alguna lo publica, su DPS aproximado. Si añades tus artefactos, también te dirá si es probable que hagas más o menos daño de lo habitual.
                  </p>
                </div>
                <div className="flex flex-wrap gap-3">
                <label className="text-xs text-slate-400 space-y-1">
                  <span className="block">Ordenar por</span>
                  <select value={teamSort} onChange={(e) => setTeamSort(e.target.value)} className="w-44 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-semibold text-white">
                    <option value="sources">Más recomendados</option>
                    <option value="dps">DPS publicado</option>
                    <option value="new">Personajes más nuevos</option>
                    <option value="mine">Mejor equipados por mí</option>
                  </select>
                </label>
                <label className="text-xs text-slate-400 space-y-1">
                  <span className="block">Equipos que usen a</span>
                  <select value={teamCharId} onChange={(e) => { setTeamCharId(e.target.value); setTeamView('all'); setTeamLimit(20); }} className="w-56 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-semibold text-white">
                    <option value="">Cualquiera (variados)</option>
                    {ownedIds.map((id) => charMap[id]).sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </label>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {[['all', 'Resumen'], ...teamGroups].map(([view, title, list]) => (
                  <button key={view} onClick={() => { setTeamView(view); setTeamLimit(20); }} aria-pressed={teamView === view} className={`px-3 py-2 rounded-xl border text-xs font-bold ${teamView === view ? 'bg-amber-400 border-amber-400 text-slate-950' : 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'}`}>
                    {title}{list && ` (${analyzedTeams.totals[view].toLocaleString('es')})`}
                  </button>
                ))}
              </div>
              {teamGroups.filter(([view]) => teamView === 'all' || teamView === view).map(([view, title, list, color]) => (
                <div key={title} className="space-y-3">
                  <h3 className={`text-xs font-bold uppercase tracking-wider ${color}`}>{title} ({analyzedTeams.totals[view].toLocaleString('es')})</h3>
                  {!list.length && <p className="text-sm text-slate-400">No hay equipos en este grupo. Marca más personajes en Mi Roster.</p>}
                  {list.slice(0, teamView === 'all' ? 5 : undefined).map((team) => (
                    <TeamCard key={team.id} team={team} builds={builds} guides={guides} teams={myTeams} setTeams={setMyTeams} onAddGear={openGear} open={expandedTeamId === team.id} onToggle={() => setExpandedTeamId(expandedTeamId === team.id ? null : team.id)} />
                  ))}
                  {teamView === 'all' && list.length > 5 && <button onClick={() => setTeamView(view)} className="text-xs font-bold text-sky-400 hover:underline">Ver más ({(analyzedTeams.totals[view] - 5).toLocaleString('es')})</button>}
                  {teamView !== 'all' && list.length < analyzedTeams.totals[view] && <button onClick={() => setTeamLimit(Math.max(teamLimit, list.length) + 20)} className="w-full py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs font-bold text-sky-400 hover:bg-slate-800">Ver 20 más (quedan {(analyzedTeams.totals[view] - list.length).toLocaleString('es')})</button>}
                </div>
              ))}
            </div>
          )}

          {activeTab === 'myteams' && <MyTeams ownedIds={ownedIds} builds={builds} guides={guides} teams={myTeams} setTeams={setMyTeams} onAddGear={openGear} />}
          {activeTab === 'alerts' && <Alerts alerts={alerts} onReview={reviewAlert} />}
          {activeTab === 'wishes' && <Wishes uid={account?.uid} wishes={wishes} setWishes={setWishes} onImport={importWishes} importing={importing} progress={wishProgress} />}
          {activeTab === 'banners' && <Banners ownedIds={ownedIds} builds={builds} wishes={pity} load={window.teyvat.fetchBanners} onOpenCharacter={(id) => { setSelectedGuideCharId(id); setActiveTab('guides'); }} />}

          {/* === MIS ARTEFACTOS === */}
          {activeTab === 'gear' && (
            <Gear ownedIds={ownedIds} builds={builds} setBuilds={setBuilds} charId={gearId} setCharId={(id) => { setGearCharId(id); setWarnings([]); }} hotkey={captureHotkey} scanning={isScanning} warnings={warnings}
              onFiles={async (files) => { for (const f of files) await latest.current.scanBlob(f); }}
              onEdit={(a) => { setEvalCharId(gearId); setEvalArtifact(fourSubs(a)); setWarnings([]); setPreviewImage(null); setActiveTab('evaluator'); }} />
          )}

          {/* === PESTAÑA 4: EVALUADOR & ESCÁNER === */}
          {activeTab === 'evaluator' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white">Evaluador & Escáner de Artefactos</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Sube una captura, pégala con <strong>Ctrl+V</strong> o pulsa tu tecla dentro del juego{' '}
                  <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 font-mono text-xs">{captureHotkey}</kbd>.
                </p>
              </div>

              {/* Zona de Escaneo */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-5">
                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const file = e.dataTransfer.files?.[0];
                      if (file && file.type.startsWith('image/')) {
                        scanBlob(file);
                      }
                    }}
                    className="bg-slate-900/80 border-2 border-dashed border-slate-700 hover:border-amber-400/60 rounded-2xl p-6 text-center transition-colors"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => { if (e.target.files[0]) scanBlob(e.target.files[0]); e.target.value = ''; }}
                      className="hidden"
                    />
                    {previewImage ? (
                      <div className="flex flex-col sm:flex-row items-center gap-4 text-left">
                        <img
                          src={previewImage}
                          alt="Captura de artefacto"
                          className="w-44 max-h-44 object-contain rounded-xl border border-slate-700"
                        />
                        <div className="space-y-2">
                          <span className="inline-flex items-center gap-1.5 text-xs text-emerald-400 font-semibold">
                            <ImageIcon className="w-4 h-4" />
                            {isScanning ? 'Leyendo imagen...' : warnings.length ? 'Lectura incompleta' : 'Captura leída'}
                          </span>
                          <p className="text-xs text-slate-400">
                            Comprueba los datos de abajo: puedes corregir lo que el lector haya entendido mal.
                          </p>
                          <div className="flex flex-wrap gap-2">
                            <button
                              onClick={() => fileInputRef.current?.click()}
                              className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-white px-3 py-1.5 rounded-lg"
                            >
                              <Upload className="w-3.5 h-3.5" />
                              Cambiar foto
                            </button>
                            <button
                              onClick={() => { setPreviewImage(null); setWarnings([]); }}
                              className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 px-3 py-1.5 rounded-lg"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Limpiar
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-3 py-2">
                        <div className="w-12 h-12 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center mx-auto">
                          <Upload className="w-5 h-5 text-amber-400" />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">
                            Arrastra una captura, súbela o presiona Ctrl + V
                          </p>
                          <p className="text-xs text-slate-400 mt-1">
                            El escáner detectará las stats del artefacto y las pondrá abajo para evaluarlas.
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                          <button
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-white px-4 py-2 rounded-xl"
                          >
                            <Upload className="w-3.5 h-3.5" />
                            Subir foto
                          </button>
                          <button
                            onClick={handleCaptureButton}
                            className="inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold px-4 py-2 rounded-xl"
                          >
                            <Camera className="w-3.5 h-3.5" />
                            Capturar pantalla
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {warnings.length > 0 && (
                    <div role="alert" className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 space-y-1">
                      {warnings.map((w) => (
                        <p key={w} className="text-xs text-amber-200 flex items-center gap-2"><AlertTriangle className="w-4 h-4 shrink-0" />{w}</p>
                      ))}
                    </div>
                  )}

                  {/* Controles Manuales */}
                  <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center gap-3 pb-3 border-b border-slate-800">
                      <CharacterAvatar character={evalChar} size="md" rounded="rounded-2xl" />
                      <div className="flex-1">
                        <label className="text-[11px] text-slate-400 block mb-1">Evaluando para</label>
                        <select
                          value={evalCharId}
                          onChange={(e) => setEvalCharId(e.target.value)}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-sm font-semibold text-white"
                        >
                          {GUIDED.map((c) => (
                            <option key={c.id} value={c.id}>{c.name} ({c.element})</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Tipo de pieza</label>
                        <select
                          value={evalArtifact.piece}
                          onChange={(e) => {
                            const piece = e.target.value, opts = MAIN_STATS[piece];
                            setEvalArtifact({ ...evalArtifact, piece, mainStat: opts.includes(evalArtifact.mainStat) ? evalArtifact.mainStat : opts[0] });
                          }}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          {PIECES.map((p) => (
                            <option key={p} value={p}>{p}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block mb-1">Stat Principal</label>
                        <select
                          value={evalArtifact.mainStat}
                          onChange={(e) => setEvalArtifact({ ...evalArtifact, mainStat: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          {MAIN_STATS[evalArtifact.piece].map((m) => (
                            <option key={m} value={m}>{m}</option>
                          ))}
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label htmlFor="set" className="text-[11px] text-slate-400 block mb-1">Set</label>
                        <select
                          id="set"
                          value={evalArtifact.set ?? ''}
                          onChange={(e) => setEvalArtifact({ ...evalArtifact, set: e.target.value || null })}
                          className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          <option value="">Sin identificar</option>
                          {SETS.map((s) => <option key={s.id} value={s.es}>{s.es}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-[11px] text-slate-400">Substats</p>
                      {evalArtifact.substats.map((s, i) => (
                        <div key={i} className="flex gap-2">
                          <select
                            aria-label={`Substat ${i + 1}`}
                            value={s.name}
                            onChange={(e) => setSub(i, { name: e.target.value })}
                            className="flex-1 min-w-0 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                          >
                            <option value="">—</option>
                            {SUB_STATS.filter((n) => n === s.name || (n !== evalArtifact.mainStat && !evalArtifact.substats.some((x) => x.name === n)))
                              .map((n) => <option key={n} value={n}>{n}</option>)}
                          </select>
                          <input
                            type="number"
                            min="0"
                            step={isPercent(s.name) ? 0.1 : 1}
                            aria-label={`Valor de substat ${i + 1}`}
                            value={s.value}
                            onChange={(e) => setSub(i, { value: e.target.value })}
                            className="w-24 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono"
                          />
                        </div>
                      ))}
                    </div>
                    <button
                      onClick={() => {
                        showToast(savePiece(evalCharId, { ...evalArtifact, substats: evalArtifact.substats.filter((s) => s.name && Number(s.value) > 0).map((s) => ({ name: s.name, value: Number(s.value) })) }));
                        setGearCharId(evalCharId); setWarnings([]); setPreviewImage(null); setActiveTab('gear');
                      }}
                      className="w-full px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-sm font-bold"
                    >
                      Guardar en {evalChar.name}
                    </button>
                  </div>
                </div>

                {/* Resultado */}
                <div className="lg:col-span-5">
                  <div className="bg-slate-900/85 border border-slate-700 rounded-2xl p-6 space-y-5 sticky top-24">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <CharacterAvatar character={evalChar} size="sm" rounded="rounded-xl" />
                        <div className="min-w-0">
                          <p className="text-xs text-slate-400">Calificación para {evalChar.name}</p>
                          <h3 className="text-lg font-bold text-white truncate">{evalArtifact.piece} • {evalArtifact.set ?? 'Set sin identificar'}</h3>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-xl border text-lg font-black shrink-0 ${TIER_CLASS[evaluation.tier]}`}>
                        {evaluation.tier}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                        <p className="text-[11px] text-slate-400">Valor Crítico (CV)</p>
                        <p className="text-xl font-black text-amber-300 mt-0.5">{evaluation.cv}</p>
                      </div>
                      <div className="bg-slate-950 border border-slate-800 rounded-xl p-3">
                        <p className="text-[11px] text-slate-400">Stat Principal</p>
                        <p className={`text-sm font-bold mt-1 ${evaluation.mainOk ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {evaluation.mainOk ? 'Correcta' : 'Cambiar'}
                        </p>
                      </div>
                    </div>

                    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4 space-y-1.5">
                      <p className="text-xs font-bold text-amber-300 uppercase tracking-wider">Veredicto</p>
                      <p className="text-sm text-slate-200 leading-relaxed">{evaluation.verdict}</p>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Mejor para (de tu roster)</p>
                      {!owners.length && <p className="text-xs text-slate-400">Marca personajes con guía en Mi Roster.</p>}
                      {owners.map((o) => (
                        <button
                          key={o.id}
                          onClick={() => setEvalCharId(o.id)}
                          className={`w-full flex items-center gap-2.5 p-1.5 pr-3 rounded-xl border text-left ${o.id === evalCharId ? 'bg-slate-800 border-amber-400/50' : 'bg-slate-950/50 border-slate-800 hover:border-slate-600'}`}
                        >
                          <CharacterAvatar character={charMap[o.id]} size="xs" rounded="rounded-lg" />
                          <span className="flex-1 text-xs font-semibold text-white">{o.name}</span>
                          <span className={`px-2 py-0.5 rounded border text-xs font-black ${TIER_CLASS[o.tier]}`}>{o.tier}</span>
                        </button>
                      ))}
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Consejos</p>
                      {evaluation.tips.map((tip, i) => (
                        <div key={i} className="flex items-start gap-2 text-xs text-slate-300 bg-slate-950/50 border border-slate-800 p-3 rounded-xl">
                          <Info className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                          <span>{tip}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* === PESTAÑA 5: GUÍA DE BUILDS === */}
          {activeTab === 'guides' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-4 space-y-2 max-h-[720px] overflow-y-auto pr-1">
                <input
                  type="text"
                  value={guideSearch}
                  onChange={(e) => setGuideSearch(e.target.value)}
                  placeholder="Buscar guía..."
                  aria-label="Buscar guía"
                  className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
                />
                {GUIDED.filter((ch) => plain(ch.name).includes(plain(guideSearch))).map((ch) => (
                  <button
                    key={ch.id}
                    onClick={() => setSelectedGuideCharId(ch.id)}
                    className={`w-full p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition-all ${
                      ch.id === selectedGuideCharId
                        ? 'bg-amber-400/15 border-amber-400/60 text-white'
                        : 'bg-slate-900/60 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CharacterAvatar character={ch} size="sm" rounded="rounded-xl" />
                      <div className="min-w-0">
                        <p className="font-bold text-sm truncate">{ch.name}</p>
                        <p className="text-[11px] text-slate-400 truncate">{ch.guide.role}</p>
                      </div>
                    </div>
                    <ElementBadge element={ch.element} size="xs" />
                  </button>
                ))}
              </div>

              <div className="lg:col-span-8 bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                  <div className="flex items-center gap-4">
                    <CharacterAvatar character={selectedGuideChar} size="lg" rounded="rounded-2xl" />
                    <div>
                      <ElementBadge element={selectedGuideChar.element} />
                      <h3 className="text-2xl font-bold text-white mt-2">{selectedGuideChar.name}</h3>
                      <p className="text-sm text-slate-400">{guide.role} • Escala con {guide.scaling}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => {
                      setEvalCharId(selectedGuideChar.id);
                      setActiveTab('evaluator');
                    }}
                    className="inline-flex items-center gap-2 bg-amber-400 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl self-start"
                  >
                    <Scan className="w-4 h-4" />
                    Evaluar pieza
                  </button>
                </div>

                <div className="bg-sky-500/10 border border-sky-500/30 rounded-xl p-4 text-xs text-slate-300 space-y-1">
                  <p className="text-sm font-bold text-white">¿Hasta qué nivel? Al {detail.level.goal}</p>
                  <p>{detail.level.why}</p>
                  {detail.level.estimated && <p className="text-slate-400">Es una estimación nuestra: las guías no hablan del nivel de este personaje.</p>}
                </div>

                <div className="space-y-2" key={selectedGuideCharId}>
                  <h4 className="text-xs font-bold uppercase text-amber-300">{detail.builds.length > 1 ? `${detail.builds.length} builds según el equipo` : 'Build recomendada'}</h4>
                  {detail.builds.map((b, i) => (
                    <details key={b.name} open={!i} className="bg-slate-950/60 border border-slate-800 rounded-xl p-4">
                      <summary className="cursor-pointer text-sm font-bold text-white">{b.name} <span className="text-xs font-normal text-slate-400">• {b.sets[0].name}</span></summary>
                      <div className="pt-3"><BuildDetails charId={selectedGuideCharId} build={b} /></div>
                    </details>
                  ))}
                </div>

                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-2">
                  <h4 className="text-xs font-bold uppercase text-slate-400">Consejos</h4>
                  <ul className="list-disc pl-4 space-y-1 text-xs text-slate-300">{detail.tips.map((t) => <li key={t}>{t}</li>)}</ul>
                </div>

                {ownedIds.includes(selectedGuideCharId) && (
                  <button onClick={() => { setTeamCharId(selectedGuideCharId); setActiveTab('teams'); }} className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:underline">
                    <Sparkles className="w-3.5 h-3.5" /> Ver equipos con {selectedGuideChar.name}
                  </button>
                )}

                <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-2">
                  <h4 className="text-xs font-bold uppercase text-slate-400">{guideBuild ? 'Tus stats frente a la referencia' : 'Stats de referencia'}</h4>
                  <p className="text-[11px] text-slate-400">Orientativas, según la guía del personaje.</p>
                  <div className="flex flex-wrap gap-x-6 gap-y-2">
                    {Object.entries(guide.ideal).map(([k, goal]) => {
                      const mine = guideBuild?.stats[k];
                      return (
                        <p key={k} className="text-sm text-white">
                          <span className="text-slate-400">{IDEAL_LABELS[k][0]}: </span>
                          {mine != null && <b className={mine >= goal * 0.95 ? 'text-emerald-300' : 'text-amber-300'}>{mine.toLocaleString('es')}{IDEAL_LABELS[k][1]} / </b>}
                          {goal.toLocaleString('es')}{IDEAL_LABELS[k][1]}
                        </p>
                      );
                    })}
                  </div>
                  {guideBuild && (
                    <p className="text-xs text-slate-400">
                      Llevas: {gearText(guideBuild) ?? guideBuild.weapon?.name ?? 'sin arma'} • {Object.entries(setCounts(guideBuild)).filter(([, n]) => n > 1).map(([s, n]) => `${n} piezas ${s}`).join(' + ') || 'piezas sueltas'}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-2">
                    <h4 className="text-xs font-bold uppercase text-slate-400">Prioridad de Talentos</h4>
                    <p className="text-sm font-semibold text-emerald-300">{guide.talents}</p>
                    <p className="text-xs text-slate-400">Substats: {guide.subs.join(' > ')}</p>
                  </div>
                  <div className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-2">
                    <h4 className="text-xs font-bold uppercase text-slate-400">Checklist de Progresión</h4>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { key: 'level', label: `Nivel ${detail.level.goal}` },
                        { key: 'weapon', label: 'Arma 90' },
                        { key: 'talents', label: '2 talentos a 9+' },
                        { key: 'set', label: 'Set completo' }
                      ].map((item) => (
                        <button
                          key={item.key}
                          onClick={() => toggleChecklist(item.key)}
                          aria-pressed={!!currentChecklist[item.key]}
                          className={`flex items-center gap-2 text-xs px-2.5 py-2 rounded-lg border ${
                            currentChecklist[item.key]
                              ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                              : 'bg-slate-900 border-slate-700 text-slate-400'
                          }`}
                        >
                          {currentChecklist[item.key] ? <Check className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />}
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-400">
                  Fuentes: {[...new Set([...detail.sources, ...guide.sources])].map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="text-sky-400 hover:underline mr-2">{new URL(u).hostname.replace('www.', '')}</a>)}
                </p>
              </div>
            </div>
          )}

          {/* === PESTAÑA 6: AJUSTES === */}
          {activeTab === 'settings' && (
            <div className="max-w-3xl space-y-6">
              <div>
                <h2 className="text-2xl font-bold text-white">Ajustes</h2>
                <p className="text-sm text-slate-400 mt-1">
                  Configura tu tecla de captura y cómo quieres que la app lea tus artefactos.
                </p>
              </div>

              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-bold text-white flex items-center gap-2">
                      <Keyboard className="w-4 h-4 text-amber-400" />
                      Botón de atajo para tomar captura
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Con Genshin delante, pulsa esta tecla mirando un artefacto. En otros programas la tecla funciona normal. Dentro del chat del juego no podrás escribirla: si te molesta, usa F8.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <kbd className="px-4 py-2 rounded-xl bg-slate-950 border border-amber-400/50 text-amber-300 font-mono text-base font-bold">
                      {isListeningHotkey ? 'Presiona una tecla...' : captureHotkey}
                    </kbd>
                    <button
                      onClick={() => setIsListeningHotkey(true)}
                      className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs px-4 py-2.5 rounded-xl"
                    >
                      Cambiar tecla
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-3">
                <h3 className="font-bold text-white">Opciones</h3>
                {[
                  ['Tecla de captura activada', hotkeyEnabled, setHotkeyEnabled],
                  ['Sincronizar mi UID al abrir la app', autoSync, setAutoSync]
                ].map(([label, value, set]) => (
                  <label key={label} className="flex items-center gap-3 text-sm text-slate-200 cursor-pointer">
                    <input type="checkbox" checked={value} onChange={(e) => set(e.target.checked)} className="w-4 h-4 accent-amber-400" />
                    {label}
                  </label>
                ))}
              </div>

              <UpdateSettings update={update} />

              <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-2xl p-5 flex gap-3">
                <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-bold text-emerald-300">No toca el juego</h4>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    TF Genshin Checker no modifica nada de Genshin Impact. Lee la imagen que tú capturas, los datos públicos de tu perfil y los avisos oficiales del juego. Solo si pulsas Importar en Mis Deseos abre, sin cambiarlo, el archivo donde el juego guarda el enlace de tu historial, y se lo pide a HoYoverse; la clave de ese enlace no se guarda ni se envía a nadie más. Las capturas se procesan en tu PC; tu UID se consulta en Enka.Network.
                  </p>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
