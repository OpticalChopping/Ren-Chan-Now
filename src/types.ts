/* ------------------------------------------------------------------------------------------------
 * Ren'Py StageLab — 数据模型
 * 设计原则：编辑器状态是可以直接编译为合法 Ren'Py 脚本的结构化“舞台提示表”。
 * 时间轴上的 start / duration 是导演时间；导出时按 start 排序线性化为 Ren'Py 语句。
 * ---------------------------------------------------------------------------------------------- */

export type AssetKind = 'background' | 'sprite' | 'ui' | 'bgm' | 'sfx' | 'voice' | 'font';

/** Ren'Py 内建的水平 / 底部对齐位置变换：at left / center / right。 */
export type PositionPreset = 'left' | 'center' | 'right';

export interface Asset {
  id: string;
  name: string;
  kind: AssetKind;
  /** 导出到 Ren'Py 工程时相对于 game/ 的路径，例如 bg/classroom_sunset.png */
  fileName: string;
  mime: string;
  /** 浏览器预览用地址：演示素材为 public 路径，上传素材为 data URL */
  url: string;
  width?: number;
  height?: number;
  duration?: number;
  size?: number;
  tags: string[];
  description?: string;
  /**
   * 图片素材的默认引擎位置预设：新插入的图片使用 Ren'Py 内建 at left / center / right；
   * 背景素材则作用于舞台背景的 scene / show。留空 / null 时使用自定义默认位置或旧默认行为。
   */
  positionPreset?: PositionPreset | null;
  /**
   * 立绘 / UI 图片素材的自定义默认中心点（0–1）。只影响以后新插入的事件；
   * 已有事件仍保存自己的 x / y。由检查器「设为该素材默认位置」写入。
   */
  defaultX?: number;
  defaultY?: number;
  source: 'demo' | 'upload';
  createdAt: number;
}

export type CharacterKind = 'adv' | 'nvl';

export interface CharacterDef {
  id: string;
  /** 显示在对话框上的名字 */
  displayName: string;
  /** 姓名 / 主题色（Ren'Py Character 的 color=，作用于说话者名字与 NVL 行标） */
  color: string;
  /** 可选：台词正文颜色（Ren'Py Character 的 what_color=）；留空沿用界面默认文字色 */
  textColor?: string;
  /** 可选：引用 fonts/ 下的字体素材（Ren'Py Character 的 who_font / what_font）；留空沿用 ADV / NVL 全局字体 */
  fontId?: string | null;
  kind: CharacterKind;
  /** 旁白：使用 Ren'Py 原生 narrator / nvl_narrator，无需 define Character */
  isNarrator?: boolean;
  description?: string;
}

export type VarType = 'int' | 'float' | 'bool' | 'str';
export type VarCategory = 'route' | 'affection' | 'flag' | 'resource';

export interface VariableDef {
  id: string;
  /** 合法 Python 标识符，例如 affection_shizuku */
  name: string;
  type: VarType;
  initial: number | boolean | string;
  min?: number;
  max?: number;
  category: VarCategory;
  description?: string;
}

export type TransitionName =
  | 'none'
  | 'dissolve'
  | 'fade'
  | 'pixellate'
  | 'move'
  | 'vpunch'
  | 'hpunch'
  | 'blinds'
  | 'squares'
  | 'wipeleft'
  | 'wiperight';

export type EntranceType =
  | 'none'
  | 'fade'
  | 'slide_left'
  | 'slide_right'
  | 'slide_up'
  | 'slide_down'
  | 'zoom_in'
  | 'zoom_out';

export type EffectType = 'flash' | 'shake' | 'zoom' | 'blur' | 'letterbox';
export type VarOp = 'set' | 'add' | 'sub' | 'toggle';

export interface VarAction {
  variableId: string;
  op: VarOp;
  value: string | number | boolean;
}

export interface ChoiceOption {
  id: string;
  text: string;
  targetStageId: string | null;
  condition?: string;
  actions: VarAction[];
}

export interface BaseEvent {
  id: string;
  /** 提示在时间轴上的起点（秒） */
  start: number;
  /** 提示持续 / 动画时长（秒）。立绘与 BGM 的显示跨度由后续事件或舞台结束推导 */
  duration: number;
  note?: string;
}

export interface DialogueEvent extends BaseEvent {
  type: 'dialogue';
  characterId: string;
  text: string;
}

export interface NvlLine {
  characterId: string;
  text: string;
}

export interface NvlEvent extends BaseEvent {
  type: 'nvl';
  lines: NvlLine[];
  pageBreakBefore?: boolean;
  /** 复古 NVL 视觉（全屏半透明页 + 扫描线）在预览中使用 */
  retro?: boolean;
  overlayTitle?: string;
}

export interface SpriteEvent extends BaseEvent {
  type: 'sprite';
  action: 'show';
  assetId: string;
  /** Ren'Py 图像 tag，也是默认的图层替换依据 */
  tag: string;
  layer: 'sprite' | 'ui';
  /**
   * 当前事件单独使用的 Ren'Py 内建位置变换。为 null / 缺省时使用下面的 x / y。
   * 在画布上拖动或修改 X/Y 会清除它，从而只移动当前实例，不改变素材默认。
   */
  positionPreset?: PositionPreset | null;
  /** 归一化中心点（0-1），同时写入 xpos/ypos + xanchor/yanchor 0.5 */
  x: number;
  y: number;
  scale: number;
  opacity: number;
  rotation: number;
  flipX: boolean;
  zorder: number;
  entrance: EntranceType;
  entranceDuration: number;
  /** 入场位移强度（以屏幕宽度比例计）或缩放强度 */
  intensity: number;
}

export interface HideEvent extends BaseEvent {
  type: 'hide';
  tag: string;
  layer: 'sprite' | 'ui';
  transition: TransitionName;
}

export interface BackgroundEvent extends BaseEvent {
  type: 'background';
  assetId: string;
  transition: TransitionName;
}

export interface EffectEvent extends BaseEvent {
  type: 'effect';
  effect: EffectType;
  /** 0-1 强度 */
  intensity: number;
}

export interface AudioEvent extends BaseEvent {
  type: 'audio';
  channel: 'bgm' | 'sfx';
  action: 'play' | 'stop';
  assetId?: string;
  volume: number;
  fadeIn: number;
  fadeOut: number;
  loop: boolean;
}

export interface ChoiceEvent extends BaseEvent {
  type: 'choice';
  prompt: string;
  nvlMenu: boolean;
  options: ChoiceOption[];
}

export interface VariableEvent extends BaseEvent {
  type: 'variable';
  variableId: string;
  op: VarOp;
  value: string | number | boolean;
}

/**
 * 时间轴上的 UI 套件切换点：执行到这个时间点后，后续舞台 / 菜单 / 舞台按钮
 * 持续使用所选 UI 套件，直到下一个 UI 切换点；新游戏开始时恢复默认套件。
 */
export interface UiSwitchEvent extends BaseEvent {
  type: 'ui_switch';
  /** 目标 UI 套件 id（Project.uiSets[].id）；编译为稳定的 slug 赋值 */
  uiSetId: string;
}

export type StageEvent =
  | DialogueEvent
  | NvlEvent
  | SpriteEvent
  | HideEvent
  | BackgroundEvent
  | EffectEvent
  | AudioEvent
  | ChoiceEvent
  | VariableEvent
  | UiSwitchEvent;

export type EventType = StageEvent['type'];

export interface Stage {
  id: string;
  name: string;
  /** Ren'Py label，例如 stage_rooftop_night */
  label: string;
  description?: string;
  backgroundAssetId: string | null;
  /** 舞台开场背景的入场转场 */
  transition: TransitionName;
  /** 时间轴最短长度（秒）；实际长度会自动伸展以容纳事件 */
  duration: number;
  events: StageEvent[];
  nextStageId: string | null;
  graph: { x: number; y: number };
  createdAt: number;
  updatedAt: number;
}

export interface ScriptFile {
  id: string;
  name: string;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export type FeatureKind =
  | 'achievements'
  | 'save'
  | 'load'
  | 'preferences'
  | 'custom'
  | 'settings_menu'
  | 'ingame_menu'
  | 'pause_menu';
export type CustomActionType = 'show_screen' | 'show_menu' | 'jump';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  /** 未解锁时显示的提示文字 */
  hint: string;
  /** 解锁条件表达式（StageLab 表达式子集）；留空视为始终解锁 */
  condition: string;
  /**
   * Steamworks 后台的成就 API 名称（如 ACH_FIRST_STEP）。
   * 留空时由内部 id 自动推导；一旦在 Steamworks 发布后不应再修改。
   */
  steamApiName?: string;
  /**
   * 稀有成就标记。写入 StageLab 成就墙 / Steamworks 对照清单；
   * Steam 实际是否显示为「稀有」由 Valve 按全球解锁率判定。
   */
  rare?: boolean;
  /** 成就小图标引用的素材 id；Steamworks 推荐 256×256 方形 PNG/JPG。 */
  iconAssetId?: string | null;
}

/**
 * 可复用的「游戏功能」：添加后可以在任意舞台中生成一个触发它的按钮。
 * - achievements：生成成就浏览 screen + 数据 / 辅助函数
 * - save / load / preferences：调用 Ren'Py 原生 ShowMenu(...)
 * - custom：用户指定 Show(screen) / ShowMenu(menu) / Jump(label)
 */
export interface FeatureDef {
  id: string;
  name: string;
  description?: string;
  kind: FeatureKind;
  achievements: AchievementDef[];
  /** 仅 kind === 'custom' 使用 */
  actionType?: CustomActionType;
  target?: string;
  createdAt: number;
  updatedAt: number;
}

/**
 * 放在某个舞台上的 UI 按钮（不占时间轴事件；整个舞台期间可见，由屏幕显示）。
 * 位置为按钮中心的归一化坐标（x/y ∈ 0..1），尺寸单位为 1920×1080 设计像素。
 */
export interface UiButtonDef {
  id: string;
  name: string;
  stageId: string;
  /** 所属 UI 套件；旧工程缺省时归入第一套（默认）UI。 */
  uiSetId?: string;
  featureId: string | null;
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
  backgroundColor: string;
  hoverColor: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  radius: number;
  fontSize: number;
  /** 可选：满足条件时才显示（StageLab 表达式子集） */
  visibleCondition?: string;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

/** 开场 / 菜单 / 多套 UI 的「前台」数据。 */
export type MenuKind = 'main' | 'settings' | 'ingame' | 'pause';

export type MenuActionType =
  | 'start'
  | 'load'
  | 'save'
  | 'preferences'
  | 'open_settings'
  | 'close_menu'
  | 'main_menu'
  | 'quit'
  | 'pref_display_window'
  | 'pref_display_fullscreen'
  | 'pref_skip_seen'
  | 'pref_skip_all'
  | 'pref_transitions_all'
  | 'pref_transitions_none'
  | 'feature'
  | 'custom_screen'
  | 'custom_menu'
  | 'custom_jump';

/**
 * 菜单里的按钮（与舞台 UI 按钮共用样式模型，但动作作用于菜单而非舞台功能）。
 * 位置同样是 1920×1080 设计空间中的归一化中心点。
 */
export interface MenuButtonDef {
  id: string;
  name: string;
  label: string;
  action: MenuActionType;
  /** action === 'feature' 时绑定的功能 id */
  featureId?: string | null;
  /** 自定义动作的目标 screen / menu / label */
  target?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  backgroundColor: string;
  hoverColor: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  radius: number;
  fontSize: number;
  visibleCondition?: string;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

export interface MenuScreenDef {
  id: string;
  kind: MenuKind;
  title: string;
  subtitle: string;
  backgroundAssetId: string | null;
  backgroundColor: string;
  overlayColor: string;
  /** 0–1；叠在背景图 / 背景色上的压暗程度 */
  overlayOpacity: number;
  titleX: number;
  titleY: number;
  titleSize: number;
  titleColor: string;
  subtitleX: number;
  subtitleY: number;
  subtitleSize: number;
  subtitleColor: string;
  buttons: MenuButtonDef[];
  createdAt: number;
  updatedAt: number;
}

/** 对话 / NVL 界面编辑：ADV 对话（say）与 NVL 文字页。 */
export type DialogueUiMode = 'adv' | 'nvl';

export type DialogueQuickAction =
  | 'rollback'
  | 'history'
  | 'skip'
  | 'auto'
  | 'save'
  | 'load'
  | 'quick_save'
  | 'quick_load'
  | 'preferences'
  | 'hide';

/**
 * 对话框 / NVL 窗体的版面与背景。
 * x / y 是相对于 1920×1080 的归一化中心点；width / height 是基础设计像素尺寸；
 * scale 是额外的整体缩放（导出用 ATL 变换生效，文字会随窗体一起缩放）。
 */
export interface DialogueUiPanelDef {
  backgroundAssetId: string | null;
  backgroundColor: string;
  borderColor: string;
  borderWidth: number;
  radius: number;
  /** 0–1；纯色 / 生成 SVG 背景的不透明度（图片素材不应用该值） */
  backgroundOpacity: number;
  /** 文本内边距（设计像素） */
  padding: number;
  /** 背景图片作为 9-slice 使用时的边距；0 表示整图拉伸 */
  imageBorder: number;
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
}

export interface DialogueNameboxDef extends DialogueUiPanelDef {
  enabled: boolean;
}

/**
 * 对话 / NVL 界面里的快捷按钮（快捷菜单）。
 * 位置同样以 1920×1080 设计空间归一化中心点表示，尺寸为设计像素。
 */
export interface DialogueUiButtonDef {
  id: string;
  label: string;
  action: DialogueQuickAction;
  x: number;
  y: number;
  width: number;
  height: number;
  backgroundColor: string;
  hoverColor: string;
  textColor: string;
  borderColor: string;
  borderWidth: number;
  radius: number;
  fontSize: number;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

/** ADV 对话界面：对话框 + 名牌 + 快捷按钮。 */
export interface DialogueUiDef {
  window: DialogueUiPanelDef;
  namebox: DialogueNameboxDef;
  buttons: DialogueUiButtonDef[];
}

/** NVL 文字页：窗口 + 快捷按钮 + 行距。 */
export interface NvlUiDef {
  window: DialogueUiPanelDef;
  buttons: DialogueUiButtonDef[];
  lineSpacing: number;
}

/** 工程级开关：只有启用后才生成 say / nvl 覆盖 screen。 */
export interface DialogueUiSettings {
  enabled: boolean;
}

export interface UiSetDef {
  id: string;
  /** 稳定 ASCII 标识（default / set_...），用于生成 screen 名称 */
  slug: string;
  name: string;
  description?: string;
  /** 满足时启用此套 UI（StageLab 表达式子集）；非默认套件留空将不会启用 */
  condition: string;
  menus: Record<MenuKind, MenuScreenDef>;
  /** 每个 UI 套件自己的 ADV 对话界面（对话框 / 名牌 / 快捷按钮） */
  dialogue: DialogueUiDef;
  /** 每个 UI 套件自己的 NVL 文字页（窗口 / 快捷按钮 / 行距） */
  nvl: NvlUiDef;
  createdAt: number;
  updatedAt: number;
}

/** 工程的 Steam 对接设置（当前仅 Steam App ID；不联网、不保存任何 Steam 凭据）。 */
export interface SteamSettings {
  /** Steamworks 应用 App ID（纯数字）；留空表示只生成本地成就，不写 config.steam_appid。 */
  appId: string;
}

export interface StudioLogoDef {
  id: string;
  name: string;
  imageAssetId: string | null;
  title: string;
  subtitle: string;
  backgroundColor: string;
  textColor: string;
  hintText: string;
  /** 展示秒数（自动前进） */
  duration: number;
  /** 淡入 / 淡出秒数（Dissolve） */
  fade: number;
  /** 允许点击跳过；关闭时用 hard pause 强制停留到计时结束 */
  allowSkip: boolean;
  note?: string;
  createdAt: number;
  updatedAt: number;
}

/** 项目级字体排版：分别指定 ADV（常规舞台对白）与 NVL（全屏文字页）的字体素材。 */
export interface TypographySettings {
  /** ADV（常规舞台）说话者与对白使用的字体素材 id；null 表示沿用目标工程的默认 GUI 字体 */
  advFontId: string | null;
  /** NVL（全屏文字页）说话者与对白使用的字体素材 id；null 表示沿用目标工程的默认 GUI 字体 */
  nvlFontId: string | null;
}

export interface OpeningConfig {
  /** 按顺序播放的开场工作室 Logo */
  logos: StudioLogoDef[];
  createdAt: number;
  updatedAt: number;
}

export interface Project {
  schemaVersion: 1;
  id: string;
  name: string;
  subtitle: string;
  author: string;
  resolution: { width: number; height: number };
  startStageId: string | null;
  assets: Asset[];
  characters: CharacterDef[];
  variables: VariableDef[];
  stages: Stage[];
  customFiles: ScriptFile[];
  /** 以文件名为键的手动覆盖内容；存在时导出与代码视图都以它为准 */
  scriptOverrides: Record<string, string>;
  /** 可复用游戏功能（成就浏览库、存档、设置等） */
  features: FeatureDef[];
  /** 舞台级 UI 按钮（由 UI 编辑器维护，编译为 screens layer 上的按钮屏幕） */
  uiButtons: UiButtonDef[];
  /** 多套 UI（第一套为新游戏默认；时间轴 ui_switch 改变活动套件，condition 仅作备用） */
  uiSets: UiSetDef[];
  /** 是否启用 StageLab 自定义对话 / NVL 界面（覆盖 say / nvl screen） */
  dialogueUi: DialogueUiSettings;
  /** 开场工作室 Logo 显示 */
  opening: OpeningConfig;
  /** Steam 对接设置（App ID）；旧工程缺省视为未配置 */
  steam?: SteamSettings;
  /** ADV / NVL 全局字体；旧工程缺省时按未配置处理 */
  typography: TypographySettings;
  nvlRetro: boolean;
  createdAt: string;
  updatedAt: string;
}

export type AppTab = 'stage' | 'routes' | 'ui' | 'frontend' | 'dialogue' | 'achievements' | 'assets' | 'variables' | 'scripts';

export interface LintIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  code: string;
  message: string;
  stageId?: string;
  eventId?: string;
  file?: string;
}

export const KIND_LABEL: Record<AssetKind, string> = {
  background: '背景',
  sprite: '立绘',
  ui: '界面 / 叠加',
  bgm: 'BGM',
  sfx: '音效',
  voice: '语音',
  font: '字体',
};

export const CATEGORY_LABEL: Record<VarCategory, string> = {
  route: '路线',
  affection: '好感度',
  flag: '剧情标记',
  resource: '资源',
};

export const EVENT_LABEL: Record<EventType, string> = {
  dialogue: '对白',
  nvl: 'NVL 段落',
  sprite: '立绘 / 叠加图',
  hide: '隐藏图像',
  background: '背景切换',
  effect: '演出特效',
  audio: '音频',
  choice: '分支选择',
  variable: '变量操作',
  ui_switch: 'UI 切换',
};

export const EFFECT_LABEL: Record<EffectType, string> = {
  flash: '闪白',
  shake: '镜头震动',
  zoom: '镜头推拉',
  blur: '模糊',
  letterbox: '电影黑边',
};

export const ENTRANCE_LABEL: Record<EntranceType, string> = {
  none: '无动画（瞬间出现）',
  fade: '淡入',
  slide_left: '从左侧滑入',
  slide_right: '从右侧滑入',
  slide_up: '自下方升起',
  slide_down: '自上方落下',
  zoom_in: '放大入场',
  zoom_out: '缩小入场',
};

export const TRANSITION_LABEL: Record<TransitionName, string> = {
  none: '无转场',
  dissolve: '溶解 dissolve',
  fade: '淡入淡出 fade',
  pixellate: '像素化 pixellate',
  move: '移动 move',
  vpunch: '垂直震动 vpunch',
  hpunch: '水平震动 hpunch',
  blinds: '百叶窗 blinds',
  squares: '方块 squares',
  wipeleft: '擦除 wipeleft',
  wiperight: '擦除 wiperight',
};

export const FEATURE_KIND_LABEL: Record<FeatureKind, string> = {
  achievements: '成就浏览库',
  save: '存档',
  load: '读档',
  preferences: '设置',
  custom: '自定义功能',
  settings_menu: '设置菜单入口',
  ingame_menu: '游戏内菜单入口',
  pause_menu: '暂停菜单入口',
};

export const CUSTOM_ACTION_LABEL: Record<CustomActionType, string> = {
  show_screen: 'Show(screen) · 打开画面',
  show_menu: 'ShowMenu(menu) · 打开菜单',
  jump: 'Jump(label) · 跳转标签',
};
