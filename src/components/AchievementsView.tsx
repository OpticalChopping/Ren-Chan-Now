import { useEffect, useMemo, useRef, useState } from 'react';
import clsx from 'clsx';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Copy,
  Download,
  Info,
  Plus,
  ShieldCheck,
  Star,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import { useApp } from '../store';
import type { AchievementDef } from '../types';
import { makeAchievement, uid } from '../lib/factories';
import { createAssetFromFile } from '../lib/assets';
import { evaluateCondition, evaluateExpression } from '../lib/expr';
import { downloadText, resolveAssetUrl, safeFileName } from '../lib/exporter';
import {
  achievementApiName,
  achievementIconIssues,
  buildSteamAchievementManifest,
  collectAchievementEntries,
  deriveSteamApiName,
  hasSteamApiNameStyle,
  isImageAsset,
  isValidSteamApiName,
  isValidSteamAppId,
  scopeOfProject,
  steamAchievementReadiness,
  steamAppIdOf,
  steamIconAsset,
  uniqueSteamApiName,
} from '../lib/steamAchievements';
import { Field, IconButton, Segmented, Select, Switch, TextArea, TextInput } from './common';

type MainView = 'wall' | 'steamworks';

export function AchievementsView() {
  const project = useApp((s) => s.project);
  const selectedFeatureId = useApp((s) => s.selectedFeatureId);
  const selectFeature = useApp((s) => s.selectFeature);
  const addFeature = useApp((s) => s.addFeature);
  const updateFeature = useApp((s) => s.updateFeature);
  const addAssets = useApp((s) => s.addAssets);
  const setSteamAppId = useApp((s) => s.setSteamAppId);
  const askConfirm = useApp((s) => s.askConfirm);
  const showToast = useApp((s) => s.showToast);

  const [selectedAchievementId, setSelectedAchievementId] = useState<string | null>(null);
  const [view, setView] = useState<MainView>('wall');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const features = useMemo(() => project.features.filter((f) => f.kind === 'achievements'), [project.features]);
  const activeFeature = features.find((f) => f.id === selectedFeatureId) ?? features[0] ?? null;
  const selectedAchievement =
    activeFeature?.achievements.find((a) => a.id === selectedAchievementId) ??
    activeFeature?.achievements[0] ??
    null;
  const selectedIndex =
    activeFeature && selectedAchievement ? activeFeature.achievements.findIndex((a) => a.id === selectedAchievement.id) : -1;

  const allEntries = useMemo(() => collectAchievementEntries(project), [project]);
  const libraryEntries = useMemo(
    () => allEntries.filter((entry) => entry.feature.id === activeFeature?.id),
    [allEntries, activeFeature?.id],
  );
  const imageAssets = useMemo(() => project.assets.filter((a) => isImageAsset(a)), [project.assets]);
  const scope = useMemo(() => scopeOfProject(project), [project.variables]);
  const readiness = useMemo(() => steamAchievementReadiness(project), [project]);
  const appId = steamAppIdOf(project);
  const appIdValid = !appId || isValidSteamAppId(appId);

  const iconAsset = selectedAchievement ? steamIconAsset(project, selectedAchievement) : null;
  const iconIssues = achievementIconIssues(iconAsset);
  const iconMissing = Boolean(selectedAchievement?.iconAssetId) && !iconAsset;
  const apiName = selectedAchievement ? achievementApiName(selectedAchievement) : '';
  const apiNameValid = isValidSteamApiName(apiName);
  const apiNameStyleOk = apiNameValid && hasSteamApiNameStyle(apiName);
  const apiNameDuplicate = Boolean(
    selectedAchievement &&
      allEntries.some(
        (entry) =>
          entry.achievement.id !== selectedAchievement.id &&
          entry.apiName.toLowerCase() === apiName.toLowerCase(),
      ),
  );
  const condition = (selectedAchievement?.condition || '').trim();
  const conditionResult = evaluateExpression(condition, scope);
  const conditionUnlocked = evaluateCondition(condition, scope);

  useEffect(() => {
    if (selectedAchievementId && activeFeature && !activeFeature.achievements.some((a) => a.id === selectedAchievementId)) {
      setSelectedAchievementId(null);
    }
  }, [activeFeature, selectedAchievementId]);

  const currentConditionText = () => {
    if (!condition) return '留空 = 始终解锁。';
    if (!conditionResult.ok) return `条件无法解析：${conditionResult.error || '语法错误'}`;
    return conditionUnlocked ? '在初始变量下满足条件，将立即解锁。' : '在初始变量下尚未满足，会在游戏过程中继续检查。';
  };

  const updateAchievements = (next: AchievementDef[]) => {
    if (!activeFeature) return;
    updateFeature(activeFeature.id, { achievements: next });
  };

  const patchSelected = (patch: Partial<AchievementDef>) => {
    if (!activeFeature || !selectedAchievement) return;
    updateAchievements(
      activeFeature.achievements.map((a) => (a.id === selectedAchievement.id ? { ...a, ...patch } : a)),
    );
  };

  const addLibrary = () => {
    addFeature('achievements');
    setSelectedAchievementId(null);
    setView('wall');
  };

  const addAchievement = () => {
    if (!activeFeature) return;
    const ach = makeAchievement({ steamApiName: uniqueSteamApiName(project, 'ACH_NEW_ACHIEVEMENT') });
    updateAchievements([...activeFeature.achievements, ach]);
    setSelectedAchievementId(ach.id);
    setView('wall');
  };

  const duplicateAchievement = () => {
    if (!activeFeature || !selectedAchievement) return;
    const newId = uid('ach');
    const sourceApi = achievementApiName(selectedAchievement);
    const copyBase = `${sourceApi.length > 120 ? sourceApi.slice(0, 120) : sourceApi}_COPY`;
    const copy: AchievementDef = {
      ...selectedAchievement,
      id: newId,
      title: `${selectedAchievement.title || '新成就'} 副本`,
      steamApiName: uniqueSteamApiName(project, copyBase),
      rare: selectedAchievement.rare === true,
      iconAssetId: selectedAchievement.iconAssetId ?? null,
    };
    const next = activeFeature.achievements.slice();
    next.splice(selectedIndex + 1, 0, copy);
    updateAchievements(next);
    setSelectedAchievementId(copy.id);
  };

  const deleteAchievement = () => {
    if (!activeFeature || !selectedAchievement) return;
    const libraryId = activeFeature.id;
    const target = selectedAchievement;
    const index = selectedIndex;
    askConfirm({
      title: `删除成就「${target.title || '未命名成就'}」？`,
      message: '会从当前 StageLab 工程中移除该成就及其条件；Steamworks 后台已创建的成就不会被自动删除。',
      confirmLabel: '删除成就',
      danger: true,
      onConfirm: () => {
        const live = useApp.getState().project.features.find((f) => f.id === libraryId);
        if (!live) return;
        const next = live.achievements.filter((a) => a.id !== target.id);
        updateFeature(libraryId, { achievements: next });
        setSelectedAchievementId(next[Math.min(index, next.length - 1)]?.id ?? null);
      },
    });
  };

  const moveAchievement = (direction: -1 | 1) => {
    if (!activeFeature || selectedIndex < 0) return;
    const target = selectedIndex + direction;
    if (target < 0 || target >= activeFeature.achievements.length) return;
    const next = activeFeature.achievements.slice();
    [next[selectedIndex], next[target]] = [next[target], next[selectedIndex]];
    updateAchievements(next);
  };

  const handleIconUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !activeFeature || !selectedAchievement) return;
    const libraryId = activeFeature.id;
    const targetId = selectedAchievement.id;
    try {
      const { asset, warning } = await createAssetFromFile(file, 'ui', project);
      addAssets([asset], warning ? [warning] : undefined);
      const live = useApp.getState().project.features.find((f) => f.id === libraryId);
      if (live) {
        updateFeature(libraryId, {
          achievements: live.achievements.map((a) => (a.id === targetId ? { ...a, iconAssetId: asset.id } : a)),
        });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : String(err), 'error');
    }
  };

  const manifest = () => buildSteamAchievementManifest(project);

  const downloadManifest = () => {
    const data = manifest();
    downloadText(
      `${JSON.stringify(data, null, 2)}\n`,
      `${safeFileName(project.name)}-steam-achievements.json`,
      'application/json;charset=utf-8',
    );
    showToast(`已下载 Steamworks 清单（${data.achievements.length} 个成就）`, 'success');
  };

  const copyManifest = async () => {
    try {
      await navigator.clipboard.writeText(`${JSON.stringify(manifest(), null, 2)}\n`);
      showToast('已复制 Steamworks 清单 JSON', 'success');
    } catch {
      showToast('复制失败：请检查浏览器剪贴板权限，或使用「下载清单」。', 'error');
    }
  };

  const selectEntry = (featureId: string, achievementId: string) => {
    selectFeature(featureId);
    setSelectedAchievementId(achievementId);
    setView('wall');
  };

  const renderWall = () => {
    if (!activeFeature) {
      return (
        <div className="ach-empty">
          <Trophy size={38} />
          <h3>还没有成就库</h3>
          <p>创建一个成就库，开始配置可在 Ren&apos;Py 与 Steam 中解锁的成就。</p>
          <button type="button" className="btn btn-primary btn-sm ach-create-first" onClick={addLibrary}>
            <Plus size={14} /> 创建成就库
          </button>
        </div>
      );
    }
    if (!libraryEntries.length) {
      return (
        <div className="ach-empty">
          <Star size={38} />
          <h3>这个成就库还没有成就</h3>
          <p>添加第一个成就，设置名称、描述、图标、稀有标记与解锁条件。</p>
          <button type="button" className="btn btn-primary btn-sm ach-create-first" onClick={addAchievement}>
            <Plus size={14} /> 新建成就
          </button>
        </div>
      );
    }
    return (
      <>
        <div className="ach-wall-summary">
          <div>
            <strong>{activeFeature.name || '未命名成就库'}</strong>
            <span>
              {libraryEntries.length} 个成就 · {libraryEntries.filter((e) => e.rare).length} 个稀有 ·{' '}
              {libraryEntries.filter((e) => e.iconPath).length} 个有图标
            </span>
          </div>
          <span className="ach-preview-note">
            <Info size={13} /> 解锁状态为工程变量初始值下的预览；实际游戏在每次 interaction 开始时按当前变量判定，并持久化解锁结果。
          </span>
        </div>
        <div className="ach-wall">
          {libraryEntries.map((entry) => {
            const ach = entry.achievement;
            const cond = (ach.condition || '').trim();
            const res = evaluateExpression(cond, scope);
            const unlocked = evaluateCondition(cond, scope);
            const isSelected = selectedAchievement?.id === ach.id;
            const iconIssuesForCard = achievementIconIssues(entry.icon);
            return (
              <button
                key={ach.id}
                type="button"
                className={clsx('ach-card', isSelected && 'is-selected', unlocked && 'is-unlocked')}
                onClick={() => setSelectedAchievementId(ach.id)}
                title="编辑这个成就"
              >
                <div className="ach-card-cover">
                  {entry.iconPath ? (
                    <img src={resolveAssetUrl(entry.icon!.url)} alt="" draggable={false} />
                  ) : (
                    <span className="ach-card-fallback">{unlocked ? '★' : '☆'}</span>
                  )}
                  <span className={clsx('ach-card-state', unlocked && 'is-unlocked')}>{unlocked ? '已解锁' : '未解锁'}</span>
                  {entry.rare && <span className="ach-badge is-rare">稀有</span>}
                  {isSelected && (
                    <span className="ach-card-editing">
                      <CheckCircle2 size={12} /> 编辑中
                    </span>
                  )}
                </div>
                <div className="ach-card-body">
                  <div className="ach-card-title">{ach.title || '未命名成就'}</div>
                  <p className="ach-card-desc">{ach.description || '（尚未填写成就描述）'}</p>
                  <p className="ach-card-hint">
                    {cond && !res.ok ? '⚠ 解锁条件无法解析' : unlocked ? (cond ? '初始变量下满足条件' : '无条件下始终解锁') : ach.hint || '尚未满足解锁条件'}
                  </p>
                  <div className="ach-card-meta">
                    <code>{entry.apiName}</code>
                    {entry.iconPath ? <span>图标 {entry.iconPath}</span> : <span className="is-missing">无图标</span>}
                  </div>
                  {entry.icon && iconIssuesForCard.length > 0 && (
                    <div className="ach-card-warn">
                      <AlertTriangle size={12} /> {iconIssuesForCard[0]}
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </>
    );
  };

  const renderSteamworks = () => {
    const readout: Array<{ label: string; value: string; kind: 'ok' | 'warn' | 'bad' | 'neutral' }> = [
      {
        label: 'Steam App ID',
        value: appId ? (appIdValid ? appId : `${appId}（无效）`) : '未配置（仅本地成就）',
        kind: appId ? (appIdValid ? 'ok' : 'bad') : 'neutral',
      },
      {
        label: 'API 名称',
        value:
          readiness.invalidApiNameCount > 0
            ? `${readiness.invalidApiNameCount} 个无效`
            : readiness.duplicateApiNames.length > 0
              ? `${readiness.duplicateApiNames.length} 组重复`
              : '全部可用',
        kind: readiness.invalidApiNameCount > 0 || readiness.duplicateApiNames.length > 0 ? 'bad' : 'ok',
      },
      {
        label: '条件',
        value: readiness.invalidConditionCount > 0 ? `${readiness.invalidConditionCount} 个无法解析` : '全部可解析',
        kind: readiness.invalidConditionCount > 0 ? 'bad' : 'ok',
      },
      {
        label: '小图标',
        value:
          readiness.total === 0
            ? '—'
            : readiness.missingIconCount > 0
              ? `${readiness.missingIconCount} 个未设置${readiness.iconWarningCount ? ` · ${readiness.iconWarningCount} 个规格提醒` : ''}`
              : readiness.iconWarningCount > 0
                ? `${readiness.iconWarningCount} 个规格提醒`
                : '全部已设置',
        kind: readiness.missingIconCount > 0 || readiness.iconWarningCount > 0 ? 'warn' : 'ok',
      },
      {
        label: '描述',
        value: readiness.missingDescriptionCount > 0 ? `${readiness.missingDescriptionCount} 个未填写` : '全部已填写',
        kind: readiness.missingDescriptionCount > 0 ? 'warn' : 'ok',
      },
    ];
    return (
      <>
        <div className="ach-steamworks-head">
          <div>
            <strong>Steamworks 对照清单</strong>
            <p>
              StageLab 不直接调用 Steamworks 管理 API，也不会上传图标。请在 Steamworks 后台按 <code>apiName</code>{' '}
              创建成就并保持信息一致；导出的游戏代码会自动注册并同步本地 / Steam 成就。
            </p>
          </div>
        </div>
        <div className="ach-readout">
          {readout.map((item) => (
            <div key={item.label} className={clsx('ach-readout-item', `is-${item.kind}`)}>
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
        {readiness.duplicateTitles.length > 0 && (
          <div className="ach-inline-warning">
            <AlertTriangle size={13} />
            <span>存在重名的成就：{readiness.duplicateTitles.join('、')}。Steamworks 中名称可以相同，但建议区分以便玩家辨认。</span>
          </div>
        )}
        <div className="ach-steam-checklist">
          <div className="ach-steam-checklist-title">
            <ShieldCheck size={15} /> Steamworks 后台核对清单
          </div>
          <ol>
            <li>
              在 Steamworks 应用下创建成就，<code>API 名称</code> 与本页完全一致（区分大小写，发布后不可修改）。
            </li>
            <li>录入成就名称、描述与图标；图标建议 256×256 方形 PNG/JPG（最小 64×64），未达成图标可使用灰度版。</li>
            <li>稀有展示由 Steam 按全球解锁率决定；本页「稀有」会写入 StageLab 与清单，供成就墙与核对使用。</li>
            <li>在 Ren&apos;Py Launcher 的 preferences → Install libraries 安装 Steam Support，并在 Steam 客户端中启动游戏。</li>
            <li>发布前运行 lint 并实机验证解锁；Steamworks 的成就更改需要发布到对应分支。</li>
          </ol>
        </div>
        {allEntries.length === 0 ? (
          <div className="ach-empty ach-empty-compact">
            <Star size={30} />
            <p>还没有可导出的成就。先到「成就墙预览」新建成就。</p>
          </div>
        ) : (
          <div className="ach-manifest-list">
            {allEntries.map((entry) => {
              const ach = entry.achievement;
              return (
                <button
                  key={`${entry.feature.id}:${ach.id}`}
                  type="button"
                  className="ach-manifest-row"
                  onClick={() => selectEntry(entry.feature.id, ach.id)}
                  title="在成就墙中编辑"
                >
                  <div className="ach-manifest-icon">
                    {entry.iconPath ? <img src={resolveAssetUrl(entry.icon!.url)} alt="" draggable={false} /> : <Star size={18} />}
                  </div>
                  <div className="ach-manifest-main">
                    <div className="ach-manifest-title">
                      <code>{entry.apiName}</code>
                      {entry.rare && <span className="ach-badge is-rare">稀有</span>}
                      {!isValidSteamApiName(entry.apiName) && <span className="ach-badge is-bad">API 名称无效</span>}
                      <span className="ach-manifest-library">{entry.feature.name}</span>
                    </div>
                    <strong>{ach.title || '未命名成就'}</strong>
                    <p>{ach.description || '（未填写描述）'}</p>
                    <div className="ach-manifest-meta">
                      <span>图标：{entry.iconPath ? `game/${entry.iconPath}` : '未设置'}</span>
                      <span>条件：{ach.condition?.trim() ? <code>{ach.condition.trim()}</code> : '始终解锁'}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </>
    );
  };

  const renderInspector = () => {
    if (!activeFeature) {
      return (
        <div className="ui-inspector-scroll">
          <div className="ach-guide">
            <Trophy size={26} />
            <h3>Steam 成就编辑</h3>
            <p>先创建一个成就库。每个成就都有独立的名称、描述、小图标、稀有标记、解锁条件与 Steam API 名称。</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={addLibrary}>
              <Plus size={14} /> 创建成就库
            </button>
          </div>
        </div>
      );
    }
    if (!selectedAchievement) {
      return (
        <div className="ui-inspector-scroll">
          <div className="ach-guide">
            <Star size={26} />
            <h3>该成就库还没有成就</h3>
            <p>添加成就后，在这里编辑 Steam API 名称、名称、描述、稀有标记、图标与解锁条件。</p>
            <button type="button" className="btn btn-primary btn-sm" onClick={addAchievement}>
              <Plus size={14} /> 新建成就
            </button>
          </div>
        </div>
      );
    }
    const rawApi = selectedAchievement.steamApiName ?? '';
    return (
      <>
        <div className="ui-inspector-head">
          <div>
            <div className="ui-eyebrow">ACHIEVEMENT</div>
            <h2>{selectedAchievement.title || '未命名成就'}</h2>
          </div>
          <div className="ach-inspector-actions">
            <IconButton
              title="上移成就"
              ariaLabel="上移成就"
              disabled={selectedIndex <= 0}
              onClick={() => moveAchievement(-1)}
            >
              <ArrowUp size={14} />
            </IconButton>
            <IconButton
              title="下移成就"
              ariaLabel="下移成就"
              disabled={selectedIndex < 0 || selectedIndex >= activeFeature.achievements.length - 1}
              onClick={() => moveAchievement(1)}
            >
              <ArrowDown size={14} />
            </IconButton>
            <IconButton title="复制成就" ariaLabel="复制成就" onClick={duplicateAchievement}>
              <Copy size={14} />
            </IconButton>
            <IconButton title="删除成就" ariaLabel="删除成就" onClick={deleteAchievement}>
              <Trash2 size={14} />
            </IconButton>
          </div>
        </div>
        <div className="ui-inspector-scroll">
          <div className="ui-inspector-section">
            <div className="ach-section-head">
              <strong>小图标</strong>
              <span>Steamworks 推荐 256×256</span>
            </div>
            <div className="ach-icon-editor">
              <div className={clsx('ach-icon-preview', !iconAsset && 'is-empty', iconMissing && 'is-missing')}>
                {iconAsset ? (
                  <img src={resolveAssetUrl(iconAsset.url)} alt="成就小图标预览" draggable={false} />
                ) : (
                  <Star size={26} />
                )}
              </div>
              <div className="ach-icon-controls">
                <div className="ach-icon-buttons">
                  <button
                    type="button"
                    className="btn btn-outline btn-sm ach-icon-upload"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload size={13} /> 上传图标
                  </button>
                  {selectedAchievement.iconAssetId && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm ach-icon-clear"
                      onClick={() => patchSelected({ iconAssetId: null })}
                    >
                      清除
                    </button>
                  )}
                </div>
                <Select
                  className="ach-icon-select"
                  value={selectedAchievement.iconAssetId ?? ''}
                  onChange={(v) => patchSelected({ iconAssetId: v || null })}
                  ariaLabel="选择成就小图标素材"
                >
                  <option value="">从素材库选择图片…</option>
                  {imageAssets.map((asset) => (
                    <option key={asset.id} value={asset.id}>
                      {asset.name}
                      {asset.width && asset.height ? ` · ${asset.width}×${asset.height}` : ''}
                    </option>
                  ))}
                </Select>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.svg"
                  className="ach-icon-file-input"
                  onChange={handleIconUpload}
                  aria-label="上传成就小图标文件"
                />
              </div>
            </div>
            {iconAsset?.fileName && (
              <div className="ach-icon-path">
                导出路径：<code>game/{iconAsset.fileName}</code>
              </div>
            )}
            {iconMissing && (
              <div className="ach-inline-warning">
                <AlertTriangle size={13} />
                <span>引用的图标素材已不存在；请重新选择或上传。</span>
              </div>
            )}
            {iconAsset && iconIssues.length > 0 && (
              <div className="ach-inline-warning">
                <AlertTriangle size={13} />
                <span>{iconIssues.join(' ')}</span>
              </div>
            )}
            <p className="ach-note">
              上传会创建 UI 素材并引用到该成就；游戏内成就浏览以 56×56 显示。Steamworks 后台可基于已达成图标自动生成未达成（灰度）图标。
            </p>
          </div>

          <div className="ui-inspector-section">
            <Field label="成就名称">
              <TextInput
                value={selectedAchievement.title}
                onChange={(v) => patchSelected({ title: v })}
                placeholder="例如：雨停之后"
              />
            </Field>
            <Field label="成就描述">
              <TextArea
                value={selectedAchievement.description}
                onChange={(v) => patchSelected({ description: v })}
                rows={3}
                placeholder="玩家在 Steam / 游戏内看到的成就描述"
              />
            </Field>
            <Field label="未解锁提示" hint="仅用于游戏内成就墙；未解锁时替代描述位置显示。">
              <TextInput
                value={selectedAchievement.hint}
                onChange={(v) => patchSelected({ hint: v })}
                placeholder="提示玩家如何解锁"
              />
            </Field>
          </div>

          <div className="ui-inspector-section">
            <div className="ach-section-head">
              <strong>Steam 对接</strong>
              <span>与 Steamworks 后台保持一致</span>
            </div>
            <Field
              label="Steam API 名称"
              hint={
                !apiNameValid
                  ? `不合法：需以字母开头、只含字母 / 数字 / 下划线，长度 4–128。当前有效值：${apiName || '（空）'}`
                  : apiNameDuplicate
                    ? `与其它成就的 API 名称重复（${apiName}）；Steam 端必须唯一。`
                    : !rawApi.trim()
                      ? `留空将自动使用 ${apiName}；建议填写与 Steamworks 后台一致的名称。`
                      : !apiNameStyleOk
                        ? `可用，但建议使用大写 ACH_ 前缀（如 ${apiName.toUpperCase()}）。发布后请勿修改。`
                        : '与 Steamworks 后台 API 名称完全相同（区分大小写）；发布后不可修改。'
              }
            >
              <TextInput
                mono
                className="ach-api-input"
                value={rawApi}
                onChange={(v) => patchSelected({ steamApiName: v })}
                placeholder={deriveSteamApiName(selectedAchievement.id)}
                invalid={!apiNameValid || apiNameDuplicate}
              />
            </Field>
            <div className="ach-rare-row">
              <div>
                <strong>稀有成就</strong>
                <p>写入 StageLab 成就墙与 Steamworks 清单。Steam 的稀有展示由 Valve 按全球解锁率判定，不能通过游戏 API 强制设置。</p>
              </div>
              <Switch
                checked={selectedAchievement.rare === true}
                onChange={(v) => patchSelected({ rare: v })}
                label="稀有"
              />
            </div>
            <div className="ach-appid-readout">
              <span>Steam App ID</span>
              <strong className={clsx(appId && !appIdValid && 'is-bad')}>
                {appId ? (appIdValid ? appId : `${appId}（无效）`) : '未配置（仅本地成就）'}
              </strong>
            </div>
          </div>

          <div className="ui-inspector-section">
            <Field
              label="解锁条件"
              hint={
                <>
                  可用变量：{project.variables.length ? project.variables.map((v) => v.name).join(' / ') : '（工程还没有变量）'}。
                  <br />
                  留空 = 始终解锁；每次 interaction 开始时求值，首次满足后调用 <code>achievement.grant</code> +{' '}
                  <code>achievement.sync</code>，解锁写入本地 persistent，之后不会因变量回落而撤销。
                </>
              }
            >
              <TextInput
                mono
                className="ach-condition-input"
                value={selectedAchievement.condition}
                onChange={(v) => patchSelected({ condition: v })}
                placeholder="例如：route_akari or route_shizuku"
                invalid={Boolean(condition) && !conditionResult.ok}
              />
            </Field>
            <div
              className={clsx(
                'ach-condition-preview',
                !condition ? 'is-auto' : !conditionResult.ok ? 'is-invalid' : conditionUnlocked ? 'is-unlocked' : 'is-locked',
              )}
            >
              {!condition ? (
                <>
                  <CheckCircle2 size={14} /> 始终解锁（空条件）
                </>
              ) : !conditionResult.ok ? (
                <>
                  <AlertTriangle size={14} /> 条件无法解析：{conditionResult.error || '语法错误'}
                </>
              ) : conditionUnlocked ? (
                <>
                  <CheckCircle2 size={14} /> 初始变量下已满足条件，将解锁
                </>
              ) : (
                <>
                  <Info size={14} /> 初始变量下尚未满足，游戏中继续检查
                </>
              )}
            </div>
            <p className="ach-note">
              {currentConditionText()} 生成后的完整逻辑在 <code>stage_ui.rpy</code> 的{' '}
              <code>stagelab_achievements_check()</code> 中，由 <code>config.start_interact_callbacks</code> 调用。
            </p>
          </div>

          <div className="ui-inspector-section">
            <div className="ach-section-head">
              <strong>生成代码 / Steamworks 对照</strong>
              <span>stage_ui.rpy</span>
            </div>
            <div className="ach-snippet">
              <code>achievement.register(&quot;{selectedAchievement.id}&quot;, steam=&quot;{apiName}&quot;)</code>
              <code>achievement.grant(&quot;{selectedAchievement.id}&quot;)</code>
              <code>achievement.sync()</code>
            </div>
            <ul className="ach-check-list">
              <li>
                <CheckCircle2 size={13} /> 运行时注册与条件解锁自动生成；Steam 未启用时写入本地 persistent。
              </li>
              <li>
                <CheckCircle2 size={13} /> 名称 / 描述 / 图标 / 稀有标记需同步维护在 Steamworks 后台；可点击上方「下载 Steamworks 清单」。
              </li>
              <li>
                <CheckCircle2 size={13} /> 目标工程会生成 <code>config.steam_appid</code>（填写 App ID 时）；若 options.rpy 已定义，请只保留一处。
              </li>
            </ul>
          </div>
        </div>
      </>
    );
  };

  return (
    <div className="ui-editor-view achievements-view">
      <aside className="ui-side panel-surface" aria-label="Steam 设置与成就列表">
        <div className="ui-side-scroll">
          <div className="ui-side-section ach-steam-side">
            <div className="ui-side-head">
              <div>
                <div className="ui-eyebrow">STEAM</div>
                <strong>Steam 对接</strong>
              </div>
              {appIdValid && appId ? (
                <span className="ach-side-chip is-ok">
                  <CheckCircle2 size={12} /> 已配置
                </span>
              ) : (
                <span className={clsx('ach-side-chip', appId && 'is-bad')}>{appId ? '无效' : '未配置'}</span>
              )}
            </div>
            <Field
              label="Steam App ID"
              hint={
                appId && !appIdValid
                  ? 'App ID 应为 Steamworks 应用的纯数字 ID，可留空仅使用本地成就。'
                  : '填写后会在 stage_ui.rpy 生成 define config.steam_appid；留空不生成。'
              }
            >
              <TextInput
                mono
                className="ach-appid-input"
                value={appId}
                onChange={(v) => setSteamAppId(v.replace(/[^\d]/g, ''))}
                placeholder="例如：480"
                invalid={Boolean(appId) && !appIdValid}
              />
            </Field>
            <p className="ach-note">
              本页只生成 Ren&apos;Py 成就注册 / 解锁代码与 Steamworks 清单，不联网、不保存 Steam 凭据，也不会调用 Steamworks 管理 API。
            </p>
          </div>

          <div className="ui-side-section">
            <div className="ui-side-head">
              <div>
                <div className="ui-eyebrow">ACHIEVEMENT LIBRARY</div>
                <strong>成就库 · {features.length}</strong>
              </div>
              <button type="button" className="btn btn-outline btn-sm ach-add-library" onClick={addLibrary}>
                <Plus size={13} /> 新建成就库
              </button>
            </div>
            {features.length === 0 ? (
              <div className="ui-side-empty">
                <Trophy size={18} />
                <p>还没有成就库。点击「新建成就库」开始；成就库可绑定到舞台上的功能按钮，用于打开游戏内成就浏览界面。</p>
              </div>
            ) : (
              <>
                {features.length > 1 && (
                  <Select
                    className="ach-library-select"
                    value={activeFeature?.id ?? ''}
                    onChange={(id) => selectFeature(id)}
                    ariaLabel="选择成就库"
                  >
                    {features.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} · {f.achievements.length} 个成就
                      </option>
                    ))}
                  </Select>
                )}
                {activeFeature && (
                  <Field label="成就库名称" className="ach-library-name">
                    <TextInput
                      value={activeFeature.name}
                      onChange={(v) => updateFeature(activeFeature.id, { name: v })}
                      placeholder="成就浏览库"
                    />
                  </Field>
                )}
              </>
            )}
          </div>

          <div className="ui-side-section">
            <div className="ui-side-head">
              <div>
                <div className="ui-eyebrow">ACHIEVEMENTS</div>
                <strong>成就 · {activeFeature?.achievements.length ?? 0}</strong>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm ach-add-achievement"
                onClick={addAchievement}
                disabled={!activeFeature}
              >
                <Plus size={13} /> 新建成就
              </button>
            </div>
            {activeFeature && activeFeature.achievements.length === 0 ? (
              <div className="ui-side-empty">
                <Star size={18} />
                <p>还没有成就。点击「新建成就」设置名称、描述、图标、稀有标记与解锁条件。</p>
              </div>
            ) : (
              <div className="ach-list">
                {libraryEntries.map((entry, index) => {
                  const isSelected = selectedAchievement?.id === entry.achievement.id;
                  return (
                    <button
                      key={entry.achievement.id}
                      type="button"
                      className={clsx('ach-row', isSelected && 'is-selected')}
                      onClick={() => setSelectedAchievementId(entry.achievement.id)}
                      title="编辑这个成就"
                    >
                      <span className="ach-row-icon">
                        {entry.iconPath ? (
                          <img src={resolveAssetUrl(entry.icon!.url)} alt="" draggable={false} />
                        ) : (
                          <Star size={16} />
                        )}
                      </span>
                      <span className="ach-row-text">
                        <strong>{entry.achievement.title || '未命名成就'}</strong>
                        <em>
                          #{index + 1} · {entry.apiName}
                          {entry.rare ? ' · 稀有' : ''}
                        </em>
                      </span>
                      {!entry.iconPath && <span className="ach-row-dot" title="尚未设置图标" />}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="ui-side-tip">
              编辑会实时保存到当前工程；稀有 / 图标 / API 名称也会直接影响 Steamworks 清单与生成代码。旧的「界面」页成就编辑仍可用，但 Steam 字段请在本页设置。
            </div>
          </div>
        </div>
      </aside>

      <main className="ui-main">
        <div className="ui-main-head">
          <div className="ui-title">
            <div className="ui-eyebrow">STEAM ACHIEVEMENTS</div>
            <h1>成就编辑器</h1>
            <p>设置 Steam 成就的名称、描述、小图标、稀有标记与解锁条件；达到条件时由生成的 Ren&apos;Py 代码自动解锁并同步 Steam。</p>
          </div>
          <div className="ui-main-controls">
            <button
              type="button"
              className="btn btn-outline btn-sm ach-download-manifest"
              onClick={downloadManifest}
              disabled={!allEntries.length && !appId}
              title="下载包含 API 名称 / 名称 / 描述 / 稀有标记 / 图标路径 / 条件的 JSON 对照清单"
            >
              <Download size={14} /> 下载 Steamworks 清单
            </button>
            <button type="button" className="btn btn-primary btn-sm ach-new-achievement" onClick={addAchievement} disabled={!activeFeature}>
              <Plus size={14} /> 新建成就
            </button>
          </div>
        </div>

        <div className="ui-ref-strip">
          <span className="ui-ref-strip-label">
            <Trophy size={13} /> 对接
          </span>
          <span>
            <b>Steam API 名称</b> 大写 ACH_ 前缀 · 与后台一致
          </span>
          <span>
            <b>解锁</b> achievement.grant + sync
          </span>
          <span>
            <b>条件</b> 每次 interaction 开始求值
          </span>
          <span>
            <b>稀有</b> 由 Steam 按全球解锁率展示
          </span>
          <span>
            <b>图标</b> 推荐 256×256 方形
          </span>
          <span className="ui-ref-strip-more">
            共 {readiness.total} 个成就 · {readiness.rareCount} 个稀有 · 当前库 {libraryEntries.length} 个
          </span>
        </div>

        <div className="ach-main-panel panel-surface">
          <div className="ach-main-toolbar">
            <Segmented<MainView>
              value={view}
              onChange={setView}
              size="sm"
              options={[
                { value: 'wall', label: '成就墙预览', title: '预览玩家看到的成就列表与初始变量下的解锁状态' },
                { value: 'steamworks', label: 'Steamworks 清单', title: '查看需要在 Steamworks 后台配置的字段与就绪情况' },
              ]}
            />
            <div className="ach-toolbar-note">
              {view === 'wall' ? (
                <>
                  <Star size={13} /> 点击卡片或左侧条目录编辑
                </>
              ) : (
                <>
                  <ShieldCheck size={13} /> 字段需与 Steamworks 后台保持一致
                </>
              )}
            </div>
            {view === 'steamworks' && (
              <button type="button" className="btn btn-outline btn-sm ach-copy-manifest" onClick={copyManifest}>
                <Copy size={13} /> 复制清单
              </button>
            )}
          </div>
          <div className="ach-main-scroll">{view === 'wall' ? renderWall() : renderSteamworks()}</div>
        </div>
      </main>

      <aside className="ui-right panel-surface" aria-label="成就属性">
        {renderInspector()}
      </aside>
    </div>
  );
}
