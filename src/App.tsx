import { useEffect } from 'react';
import { Clapperboard } from 'lucide-react';
import { useApp } from './store';
import { TopBar } from './components/TopBar';
import { StageWorkspace } from './components/StageWorkspace';
import { RouteGraph } from './components/RouteGraph';
import { AssetLibrary } from './components/AssetLibrary';
import { VariableManager } from './components/VariableManager';
import { ScriptEditorView } from './components/ScriptEditorView';
import { ModalHost } from './components/ModalHost';
import { TooltipLayer } from './components/TooltipLayer';
import { LogDock } from './components/LogDock';
import { UiEditorView } from './components/UiEditorView';
import { FrontendEditorView } from './components/FrontendEditorView';
import { DialogueUiView } from './components/DialogueUiView';
import { AchievementsView } from './components/AchievementsView';
import { ensureProjectFontsLoaded } from './lib/fonts';

function isEditable(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (target.isContentEditable) return true;
  if (target.closest('.cm-editor')) return true;
  return false;
}

export default function App() {
  const hydrated = useApp((s) => s.hydrated);
  const activeTab = useApp((s) => s.activeTab);
  const modal = useApp((s) => s.modal);
  const confirm = useApp((s) => s.confirm);
  const theme = useApp((s) => s.theme);
  const quickEditEventId = useApp((s) => s.quickEditEventId);
  // 只有字体素材集合变化时才重新注册 FontFace，避免每次编辑都触发 App 重渲染。
  const fontSignature = useApp((s) =>
    s.project.assets
      .filter((a) => a.kind === 'font')
      .map((a) => `${a.id}:${a.url.length}:${a.url.slice(-16)}`)
      .join('|'),
  );

  useEffect(() => {
    void useApp.getState().hydrate();
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.style.colorScheme = theme;
  }, [theme]);

  // 注册字体素材到浏览器，供预览与字体排版弹窗实时显示。
  useEffect(() => {
    void ensureProjectFontsLoaded(useApp.getState().project);
  }, [fontSignature]);

  // 弹窗打开时暂停预览，避免在弹窗背后继续播放音频
  useEffect(() => {
    if (modal || confirm || quickEditEventId) useApp.getState().pause();
  }, [modal, confirm, quickEditEventId]);

  // 全局快捷键：撤销 / 重做 / Escape
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const st = useApp.getState();
      if (e.key === 'Escape') {
        if (st.confirm) {
          e.preventDefault();
          st.closeConfirm();
        } else if (st.modal === 'help') {
          // HelpModal 自己处理 Escape
        } else if (st.modal) {
          // HelpModal 自己处理 Escape；其余弹窗在焦点不位于输入框时由这里统一关闭
          // （角色标识符输入框会用 Esc 还原并失焦，因此先让输入框自己处理）
          const target = e.target;
          if (target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
          e.preventDefault();
          st.closeModal();
        } else if (st.logPanelOpen) {
          e.preventDefault();
          st.setLogPanelOpen(false);
        }
        return;
      }
      // 日志与终端：Ctrl + `（在输入框内也生效）
      if ((e.ctrlKey || e.metaKey) && !e.altKey && (e.code === 'Backquote' || e.key === '`')) {
        if (!st.confirm && !st.modal) {
          e.preventDefault();
          st.toggleLogPanel();
        }
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod || e.altKey) return;
      if (isEditable(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === 'z') {
        e.preventDefault();
        if (e.shiftKey) st.redo();
        else st.undo();
      } else if (key === 'y') {
        e.preventDefault();
        st.redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  if (!hydrated) {
    return (
      <div className="app-loading">
        <div className="app-loading-mark">
          <Clapperboard size={26} />
        </div>
        <div className="app-loading-name">StageLab<span>.</span></div>
        <div className="app-loading-sub">正在载入本地工程与素材…</div>
        <div className="app-loading-bar"><span /></div>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <TopBar />
      <div className="app-body">
        {activeTab === 'stage' && <StageWorkspace />}
        {activeTab === 'routes' && <RouteGraph />}
{activeTab === 'ui' && <UiEditorView />}
        {activeTab === 'frontend' && <FrontendEditorView />}
        {activeTab === 'dialogue' && <DialogueUiView />}
        {activeTab === 'achievements' && <AchievementsView />}
        {activeTab === 'assets' && <AssetLibrary />}
        {activeTab === 'variables' && <VariableManager />}
        {activeTab === 'scripts' && <ScriptEditorView />}
      </div>
      <ModalHost />
      <LogDock />
      <TooltipLayer />
    </div>
  );
}
