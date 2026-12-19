/* 本地持久化：IndexedDB 可容纳包含上传素材 data URL 的完整工程。 */
import { get, set, del, createStore } from 'idb-keyval';
import type { Project } from '../types';

const store = createStore('renpy-stagelab', 'projects');
const PROJECT_KEY = 'project.current.v1';

export async function loadStoredProject(): Promise<Project | null> {
  try {
    const p = await get<Project>(PROJECT_KEY, store);
    if (p && p.schemaVersion === 1 && Array.isArray(p.stages)) return p;
    return null;
  } catch {
    return null;
  }
}

export async function saveStoredProject(project: Project): Promise<void> {
  await set(PROJECT_KEY, project, store);
}

export async function clearStoredProject(): Promise<void> {
  try {
    await del(PROJECT_KEY, store);
  } catch {
    // ignore
  }
}
