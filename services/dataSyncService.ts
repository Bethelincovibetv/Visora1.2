import { CreatedVideo, Project } from '../types';
import { 
  syncFirebaseSaveVideo, 
  syncFirebaseFetchVideos, 
  syncFirebaseSaveVoiceover, 
  syncFirebaseFetchVoiceovers 
} from './firebaseService';
import { 
  apiCreateProject, 
  apiListProjects, 
  apiCreateAsset, 
  apiGetAssetSignedUrl,
  LovableProjectPayload,
  LovableAssetPayload
} from './supabaseService';

// ============================================================================
// PROJECTS SYNC (Lovable Cloud / Supabase + LocalStorage)
// ============================================================================

export async function syncSaveProject(project: Project): Promise<void> {
  // 1. Update local storage for immediate UI feedback
  try {
    const saved = localStorage.getItem('vixora_projects');
    const existing: Project[] = saved ? JSON.parse(saved) : [];
    const updated = [project, ...existing.filter(p => p.id !== project.id)];
    localStorage.setItem('vixora_projects', JSON.stringify(updated));
  } catch (err) {
    console.error('Error saving project to localStorage:', err);
  }

  // 2. Sync to Lovable Cloud / Supabase /projects/create
  try {
    const payload: LovableProjectPayload = {
      id: project.id,
      title: project.title,
      topic: project.topic,
      status: project.status,
      aspectRatio: project.aspectRatio,
      targetDuration: project.targetDuration,
      scriptText: project.scriptText,
      voiceoverUrl: project.voiceoverUrl,
      videoUrl: project.videoUrl,
      thumbnailUrl: project.thumbnailUrl,
      metadata: {
        chatHistory: project.chatHistory,
        sourcedVideos: project.sourcedVideos,
      },
    };

    await apiCreateProject(payload);
  } catch (err) {
    console.warn('Lovable/Supabase project sync note:', err);
  }
}

export async function syncFetchProjects(): Promise<Project[]> {
  let localProjects: Project[] = [];
  try {
    const saved = localStorage.getItem('vixora_projects');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        localProjects = parsed.filter(p => !p.id.startsWith('proj_demo_'));
      }
    }
  } catch (err) {
    console.error('Error reading localStorage projects:', err);
  }

  // Fetch from Lovable Cloud / Supabase /projects/list
  let remoteProjects: Project[] = [];
  try {
    const { projects, error } = await apiListProjects();
    if (!error && projects && projects.length > 0) {
      remoteProjects = projects;
    }
  } catch (err) {
    console.warn('Lovable/Supabase fetch projects note:', err);
  }

  // Merge remote and local without duplicates
  const mergedMap = new Map<string, Project>();
  [...remoteProjects, ...localProjects].forEach(p => mergedMap.set(p.id, p));
  const merged = Array.from(mergedMap.values());
  
  if (merged.length > 0) {
    try {
      localStorage.setItem('vixora_projects', JSON.stringify(merged));
    } catch {}
  }
  
  return merged;
}

// ============================================================================
// CREATED VIDEOS & ASSETS SYNC (Lovable Cloud / Supabase + Firestore + LocalStorage)
// ============================================================================

export async function syncSaveCreatedVideo(video: CreatedVideo, projectId?: string): Promise<void> {
  // 1. Update local storage first for immediate offline availability
  try {
    const saved = localStorage.getItem('ggd_created_videos');
    const existing: CreatedVideo[] = saved ? JSON.parse(saved) : [];
    const updated = [video, ...existing.filter(v => v.id !== video.id)];
    localStorage.setItem('ggd_created_videos', JSON.stringify(updated));
  } catch (err) {
    console.error("Error saving video to localStorage:", err);
  }

  // 2. Sync asset to Lovable Cloud / Supabase /assets/create
  try {
    const assetPayload: LovableAssetPayload = {
      id: `asset_vid_${video.id}`,
      projectId: projectId || (video as any).projectId || null,
      name: video.topic || 'Rendered Video',
      type: 'video',
      url: video.videoUrl || '',
      format: video.format || 'mp4',
      duration: video.duration || '',
      resolution: video.resolution || '1080p',
      metadata: {
        aspectRatio: video.aspectRatio,
        scriptText: video.scriptText,
        date: video.date,
      },
    };
    await apiCreateAsset(assetPayload);
  } catch (sbErr) {
    console.warn("Supabase asset sync note:", sbErr);
  }

  // 3. Sync to Firebase Firestore for backward compatibility
  try {
    await syncFirebaseSaveVideo(video);
  } catch (err) {
    console.warn("Firebase video sync note:", err);
  }
}

export async function syncFetchCreatedVideos(): Promise<CreatedVideo[]> {
  let localVideos: CreatedVideo[] = [];
  try {
    const saved = localStorage.getItem('ggd_created_videos');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        localVideos = parsed.filter(v => v.videoUrl && typeof v.videoUrl === 'string' && v.videoUrl.trim() !== '' && !v.id.toString().startsWith('demo_'));
      }
    }
  } catch (err) {
    console.error("Error reading localStorage videos:", err);
  }

  // Fetch from Firebase Firestore
  let firebaseVideos: CreatedVideo[] = [];
  try {
    firebaseVideos = await syncFirebaseFetchVideos();
  } catch (err) {
    console.warn("Firebase fetch videos note:", err);
  }

  // Merge sources seamlessly without duplicates, ensuring only valid playable video URLs
  const mergedMap = new Map<string, CreatedVideo>();
  [...firebaseVideos, ...localVideos].forEach(v => {
    if (v.videoUrl && typeof v.videoUrl === 'string' && v.videoUrl.trim() !== '' && !v.id.toString().startsWith('demo_')) {
      mergedMap.set(v.id, v);
    }
  });
  const merged = Array.from(mergedMap.values());
  try {
    localStorage.setItem('ggd_created_videos', JSON.stringify(merged));
  } catch {}
  return merged;
}

// ============================================================================
// ASSET SIGNED URL RETRIEVAL (/assets/signed-url)
// ============================================================================

export async function syncGetAssetSignedUrl(assetUrlOrPath: string): Promise<string> {
  if (!assetUrlOrPath) return '';
  try {
    const { signedUrl, error } = await apiGetAssetSignedUrl(assetUrlOrPath);
    if (!error && signedUrl) {
      return signedUrl;
    }
  } catch (err) {
    console.warn("Signed URL generation warning:", err);
  }
  return assetUrlOrPath;
}

// ============================================================================
// VOICEOVER HISTORY SYNC (IndexedDB + Quota-Safe LocalStorage + Cloud)
// ============================================================================

const VOICEOVER_LOCAL_STORAGE_KEY = 'vixora_voiceover_history';
const VOICEOVER_IDB_NAME = 'vixora_media_store';
const VOICEOVER_IDB_STORE = 'voiceover_history';
const VOICEOVER_LOCAL_MAX_BYTES = 1_200_000;

export interface VoiceoverHistoryEntry {
  id: string;
  text: string;
  audioBase64: string;
  date: string;
}

function openVoiceoverDb(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    try {
      const req = window.indexedDB.open(VOICEOVER_IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VOICEOVER_IDB_STORE)) {
          db.createObjectStore(VOICEOVER_IDB_STORE, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGetAllVoiceovers(): Promise<VoiceoverHistoryEntry[]> {
  const db = await openVoiceoverDb();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICEOVER_IDB_STORE, 'readonly');
      const store = tx.objectStore(VOICEOVER_IDB_STORE);
      const req = store.getAll();
      req.onsuccess = () => {
        const rows = Array.isArray(req.result) ? req.result : [];
        rows.sort((a: any, b: any) => (b.orderTs || 0) - (a.orderTs || 0));
        resolve(rows.map(({ id, text, audioBase64, date }: any) => ({ id, text, audioBase64: audioBase64 || '', date })));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

async function idbPutVoiceover(item: VoiceoverHistoryEntry): Promise<void> {
  const db = await openVoiceoverDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICEOVER_IDB_STORE, 'readwrite');
      const store = tx.objectStore(VOICEOVER_IDB_STORE);
      store.put({ ...item, orderTs: Date.now() });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbPutManyVoiceovers(items: VoiceoverHistoryEntry[]): Promise<void> {
  const db = await openVoiceoverDb();
  if (!db || items.length === 0) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICEOVER_IDB_STORE, 'readwrite');
      const store = tx.objectStore(VOICEOVER_IDB_STORE);
      const now = Date.now();
      items.forEach((item, idx) => {
        store.put({ ...item, orderTs: now - idx });
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function idbDeleteVoiceover(id: string): Promise<void> {
  const db = await openVoiceoverDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VOICEOVER_IDB_STORE, 'readwrite');
      const store = tx.objectStore(VOICEOVER_IDB_STORE);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function safePersistVoiceoverLocalCache(items: VoiceoverHistoryEntry[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;

  // Keep localStorage small to avoid QuotaExceededError; full audio lives in IndexedDB + Cloud.
  const candidates: VoiceoverHistoryEntry[][] = [];
  const compactWithAudio = items.slice(0, 3).map((item, idx) => ({
    ...item,
    audioBase64: idx < 2 && item.audioBase64 && item.audioBase64.length <= 400_000 ? item.audioBase64 : ''
  }));
  const metadataOnly = items.slice(0, 20).map((item) => ({
    id: item.id,
    text: item.text,
    date: item.date,
    audioBase64: ''
  }));
  const minimalMetadata = items.slice(0, 8).map((item) => ({
    id: item.id,
    text: item.text.slice(0, 200),
    date: item.date,
    audioBase64: ''
  }));

  candidates.push(compactWithAudio, metadataOnly, minimalMetadata, []);

  for (const candidate of candidates) {
    try {
      const serialized = JSON.stringify(candidate);
      if (serialized.length > VOICEOVER_LOCAL_MAX_BYTES && candidate.length > 0) {
        continue;
      }
      localStorage.setItem(VOICEOVER_LOCAL_STORAGE_KEY, serialized);
      return;
    } catch {
      // Retry smaller payload on QuotaExceededError without failing or spamming errors
    }
  }
}

export async function syncSaveVoiceover(voiceoverItem: VoiceoverHistoryEntry, projectId?: string): Promise<void> {
  let existing: VoiceoverHistoryEntry[] = [];
  try {
    const idbItems = await idbGetAllVoiceovers();
    if (idbItems.length > 0) {
      existing = idbItems;
    } else {
      const saved = localStorage.getItem(VOICEOVER_LOCAL_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) existing = parsed;
      }
    }
  } catch {
    existing = [];
  }

  const updated = [voiceoverItem, ...existing.filter((item) => item.id !== voiceoverItem.id)];
  await idbPutVoiceover(voiceoverItem);
  safePersistVoiceoverLocalCache(updated);

  // Sync to Lovable Cloud / Supabase /assets/create as voiceover audio asset
  try {
    await apiCreateAsset({
      id: `asset_vo_${voiceoverItem.id}`,
      projectId: projectId || null,
      name: `Voiceover: ${voiceoverItem.text.slice(0, 30)}...`,
      type: 'voiceover',
      url: voiceoverItem.audioBase64 ? 'data:audio/mp3;base64,' + voiceoverItem.audioBase64.replace(/^data:audio\/\w+;base64,/, '') : '',
      format: 'mp3',
      metadata: {
        date: voiceoverItem.date,
        textSnippet: voiceoverItem.text.slice(0, 100),
      },
    });
  } catch (sbErr) {
    console.warn("Supabase voiceover asset save note:", sbErr);
  }

  // Sync to Firebase Firestore
  try {
    await syncFirebaseSaveVoiceover(voiceoverItem);
  } catch (err) {
    console.warn("Firebase voiceover sync note:", err);
  }
}

export async function syncDeleteVoiceover(id: string): Promise<void> {
  await idbDeleteVoiceover(id);
  try {
    const idbItems = await idbGetAllVoiceovers();
    safePersistVoiceoverLocalCache(idbItems.filter((item) => item.id !== id));
  } catch {
    try {
      const saved = localStorage.getItem(VOICEOVER_LOCAL_STORAGE_KEY);
      const parsed = saved ? JSON.parse(saved) : [];
      if (Array.isArray(parsed)) {
        safePersistVoiceoverLocalCache(parsed.filter((item: any) => item.id !== id));
      }
    } catch {}
  }
}

export async function syncFetchVoiceovers(): Promise<VoiceoverHistoryEntry[]> {
  let idbItems: VoiceoverHistoryEntry[] = [];
  try {
    idbItems = await idbGetAllVoiceovers();
  } catch {}

  let localItems: VoiceoverHistoryEntry[] = [];
  try {
    const saved = localStorage.getItem(VOICEOVER_LOCAL_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) localItems = parsed;
    }
  } catch {}

  // Fetch from Firebase Firestore
  let firebaseItems: VoiceoverHistoryEntry[] = [];
  try {
    firebaseItems = await syncFirebaseFetchVoiceovers();
  } catch (err) {
    console.warn("Firebase fetch voiceovers note:", err);
  }

  const map = new Map<string, VoiceoverHistoryEntry>();
  [...firebaseItems, ...localItems, ...idbItems].forEach((item) => {
    if (!item || !item.id) return;
    const prev = map.get(item.id);
    if (!prev) {
      map.set(item.id, item);
    } else {
      map.set(item.id, {
        ...prev,
        ...item,
        audioBase64: item.audioBase64 || prev.audioBase64 || ''
      });
    }
  });

  const merged = Array.from(map.values());
  if (merged.length > 0) {
    await idbPutManyVoiceovers(merged);
    safePersistVoiceoverLocalCache(merged);
  }
  return merged;
}
