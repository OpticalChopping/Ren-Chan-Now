import type {
  AudioEvent,
  CharacterDef,
  ChoiceEvent,
  ChoiceOption,
  DialogueEvent,
  EffectEvent,
  EffectType,
  EntranceType,
  HideEvent,
  NvlEvent,
  Project,
  Project as ProjectType,
  Stage,
  StageEvent,
  SpriteEvent,
  TransitionName,
  VariableDef,
  VariableEvent,
  VarOp,
} from './types';
import { DEMO_ASSETS } from './seedAssets.generated';
import { makeDefaultDialogueUiSettings, makeDefaultOpening, makeDefaultUiSet } from './lib/factories';

const CREATED = '2026-12-15T10:00:00.000Z';

function say(id: string, start: number, characterId: string, text: string, duration = 2.2, note?: string): DialogueEvent {
  return { id, type: 'dialogue', characterId, text, start, duration, note };
}

function nvl(
  id: string,
  start: number,
  duration: number,
  title: string,
  lines: NvlEvent['lines'],
  note?: string,
): NvlEvent {
  return { id, type: 'nvl', start, duration, lines, overlayTitle: title, retro: true, note };
}

function show(
  id: string,
  start: number,
  assetId: string,
  tag: string,
  opts: Partial<Omit<SpriteEvent, 'id' | 'type' | 'start' | 'assetId' | 'tag'>> = {},
): SpriteEvent {
  const layer = opts.layer ?? 'sprite';
  return {
    id,
    type: 'sprite',
    action: 'show',
    start,
    duration: 1,
    assetId,
    tag,
    layer,
    x: 0.5,
    y: 0.62,
    scale: 0.86,
    opacity: 1,
    rotation: 0,
    flipX: false,
    zorder: layer === 'ui' ? 70 : 20,
    entrance: 'fade',
    entranceDuration: 0.6,
    intensity: 0.15,
    ...opts,
  };
}

function ui(
  id: string,
  start: number,
  assetId: string,
  tag: string,
  x: number,
  y: number,
  scale: number,
  entrance: EntranceType,
  entranceDuration: number,
  intensity = 0.12,
): SpriteEvent {
  return show(id, start, assetId, tag, {
    layer: 'ui',
    x,
    y,
    scale,
    entrance,
    entranceDuration,
    intensity,
    zorder: 75,
  });
}

function hide(id: string, start: number, tag: string, layer: 'sprite' | 'ui' = 'ui', transition: TransitionName = 'dissolve'): HideEvent {
  return { id, type: 'hide', tag, layer, start, duration: 0.4, transition };
}

function audio(
  id: string,
  start: number,
  channel: 'bgm' | 'sfx',
  assetId: string,
  opts: Partial<Omit<AudioEvent, 'id' | 'type' | 'start' | 'channel' | 'assetId'>> = {},
): AudioEvent {
  return {
    id,
    type: 'audio',
    start,
    duration: channel === 'sfx' ? 2.4 : 4,
    channel,
    action: 'play',
    assetId,
    volume: channel === 'bgm' ? 0.72 : 0.45,
    fadeIn: channel === 'bgm' ? 1.4 : 0,
    fadeOut: channel === 'bgm' ? 1.2 : 0,
    loop: channel === 'bgm',
    ...opts,
  };
}

function effect(id: string, start: number, kind: EffectType, duration: number, intensity: number, note?: string): EffectEvent {
  return { id, type: 'effect', start, duration, effect: kind, intensity, note };
}

function choice(
  id: string,
  start: number,
  duration: number,
  prompt: string,
  options: ChoiceOption[],
  nvlMenu = false,
): ChoiceEvent {
  return { id, type: 'choice', start, duration, prompt, options, nvlMenu };
}

function variable(id: string, start: number, variableId: string, op: VarOp, value: string | number | boolean): VariableEvent {
  return { id, type: 'variable', start, duration: 0.4, variableId, op, value };
}

function opt(
  id: string,
  text: string,
  targetStageId: string | null,
  actions: ChoiceOption['actions'],
  condition?: string,
): ChoiceOption {
  return { id, text, targetStageId, actions, condition };
}

// ------------------------------------------------------------------------------------------------
// Characters & variables
// ------------------------------------------------------------------------------------------------

const characters: CharacterDef[] = [
  { id: 'narrator', displayName: '旁白', color: '#cfd5e6', kind: 'adv', isNarrator: true, description: 'ADV 旁白，使用 Ren\'Py 原生 narrator。' },
  { id: 'narrator_nvl', displayName: '旁白', color: '#cfd5e6', kind: 'nvl', isNarrator: true, description: 'NVL 旁白，导出为 Character(None, kind=nvl)。' },
  { id: 'me', displayName: '我', color: '#c7d2fe', kind: 'adv', description: '主角（ADV）。' },
  { id: 'akari', displayName: '明里', color: '#ffbf85', kind: 'adv', description: '明里 · ADV 对白。' },
  { id: 'akari_nvl', displayName: '明里', color: '#ffbf85', kind: 'nvl', description: '明里 · NVL 页面专用。' },
  { id: 'shizuku', displayName: '雫', color: '#8ed8ff', kind: 'adv', description: '雫 · ADV 对白。' },
  { id: 'shizuku_nvl', displayName: '雫', color: '#8ed8ff', kind: 'nvl', description: '雫 · NVL 页面专用。' },
];

const variables: VariableDef[] = [
  { id: 'v-route-akari', name: 'route_akari', type: 'bool', initial: false, category: 'route', description: '明里线标记：序章选择「一起上天台」后为 True。' },
  { id: 'v-route-shizuku', name: 'route_shizuku', type: 'bool', initial: false, category: 'route', description: '雫线标记：序章选择「去旧校舍找雫」后为 True。' },
  { id: 'v-aff-akari', name: 'affection_akari', type: 'int', initial: 3, min: 0, max: 20, category: 'affection', description: '明里好感度。' },
  { id: 'v-aff-shizuku', name: 'affection_shizuku', type: 'int', initial: 4, min: 0, max: 20, category: 'affection', description: '雫好感度。' },
  { id: 'v-courage', name: 'courage', type: 'int', initial: 1, min: 0, max: 5, category: 'flag', description: '主角的勇气；在序章末尾 +1。' },
  { id: 'v-remembered-rain', name: 'remembered_rain', type: 'bool', initial: false, category: 'flag', description: '雨夜屋檐下是否牵住了她的手。' },
];

// ------------------------------------------------------------------------------------------------
// Stage 1 — 序章 · 黄昏教室（ADV → NVL → ADV → 分支）
// ------------------------------------------------------------------------------------------------

const classroomEvents: StageEvent[] = [
  audio('evt-c-bgm', 0, 'bgm', 'bgm-after-school', { duration: 4, volume: 0.72, fadeIn: 1.2, fadeOut: 1.5, loop: true, note: '放学后的钢琴主题' }),
  ui('evt-c-card', 0.4, 'ui-chapter-card', 'ui_chapter_card', 0.5, 0.32, 0.8, 'fade', 1.0, 0.3),
  say('evt-c-d1', 1.2, 'narrator', '放学后的教室，只剩下夕阳和没来得及收起的粉笔灰。', 1.9),
  say('evt-c-d2', 3.2, 'me', '……又把钥匙忘在抽屉里了。', 1.8),
  hide('evt-c-hidecard', 5.0, 'ui_chapter_card', 'ui', 'dissolve'),
  show('evt-c-akari', 5.2, 'sprite-akari-smile', 'sprite_akari', { x: 0.69, y: 0.72, scale: 0.86, entrance: 'slide_left', entranceDuration: 0.7, intensity: 0.12, zorder: 20 }),
  say('evt-c-d3', 5.8, 'akari', '呦，我就知道你还在这里。', 1.8),
  say('evt-c-d4', 7.7, 'me', '明里？你不是已经回去了吗。', 1.6),
  say('evt-c-d5', 9.4, 'akari', '走到一半才想起，值日表还没擦呢。……对了，你听说了吗？旧校舍的屋顶，今晚会亮灯。', 2.8),
  audio('evt-c-heartbeat', 12.2, 'sfx', 'sfx-heartbeat', { duration: 1.5, volume: 0.42 }),
  nvl(
    'evt-c-nvl',
    12.4,
    8.2,
    '旧校舍 · 雨还没停',
    [
      { characterId: 'narrator_nvl', text: '夕阳沉下去以后，走廊尽头传来很轻的脚步声。' },
      { characterId: 'shizuku_nvl', text: '……原来还有人，和我一样没有离开。' },
      { characterId: 'shizuku_nvl', text: '如果现在开口，会不会把这场黄昏，吵醒呢。' },
    ],
    '在普通 ADV 对话中插入的 NVL 段落；此处切换为 NVL 角色，结束后再回到 ADV。',
  ),
  say('evt-c-d6', 20.8, 'akari', '喂——发什么呆呢？', 1.7),
  variable('evt-c-courage', 22.3, 'v-courage', 'add', 1),
  audio('evt-c-chime', 22.5, 'sfx', 'sfx-chime', { duration: 2.4, volume: 0.4 }),
  choice('evt-c-choice', 23.0, 5.0, '要怎么做？', [
    opt('opt-rooftop', '和明里一起上天台', 'stage-rooftop', [
      { variableId: 'v-aff-akari', op: 'add', value: 2 },
      { variableId: 'v-route-akari', op: 'set', value: true },
    ]),
    opt('opt-shizuku', '去旧校舍找雫', 'stage-rain', [
      { variableId: 'v-aff-shizuku', op: 'add', value: 2 },
      { variableId: 'v-route-shizuku', op: 'set', value: true },
    ], 'affection_shizuku >= 3'),
  ]),
];

// ------------------------------------------------------------------------------------------------
// Stage 2 — 天台 · 月与夜风（明里线）
// ------------------------------------------------------------------------------------------------

const rooftopEvents: StageEvent[] = [
  audio('evt-r-bgm', 0, 'bgm', 'bgm-night-rain', { duration: 4, volume: 0.75, fadeIn: 1.6, fadeOut: 1.2, loop: true }),
  ui('evt-r-tag', 0.4, 'ui-location-tag', 'ui_location_tag', 0.2, 0.16, 0.6, 'slide_down', 0.5, 0.1),
  audio('evt-r-thunder', 0.8, 'sfx', 'sfx-thunder', { duration: 3.4, volume: 0.5 }),
  show('evt-r-akari', 1.2, 'sprite-akari-smile', 'sprite_akari', { x: 0.7, y: 0.72, scale: 0.88, entrance: 'slide_right', entranceDuration: 0.75, intensity: 0.15, zorder: 20 }),
  say('evt-r-d1', 1.8, 'akari', '看，整座城市都像沉进了水里。', 1.9),
  say('evt-r-d2', 3.8, 'me', '风有点大……你不冷吗？', 1.7),
  say('evt-r-d3', 5.6, 'akari', '冷啊。所以——才想找个人，一起在这里站一会儿。', 2.8),
  audio('evt-r-heartbeat', 8.2, 'sfx', 'sfx-heartbeat', { duration: 1.5, volume: 0.46 }),
  say('evt-r-d4', 8.7, 'me', '……明里。', 1.7),
  effect('evt-r-zoom', 10.4, 'zoom', 1.6, 0.45, '镜头缓慢推近，强调她的停顿。'),
  say('evt-r-d5', 10.6, 'akari', '别、别用那种表情看我啦。', 2.0),
  nvl(
    'evt-r-nvl',
    13.0,
    7.2,
    '月下的真心话',
    [
      { characterId: 'akari_nvl', text: '……其实，我并不是忘了值日表。' },
      { characterId: 'akari_nvl', text: '我只是想找个理由，把你留得久一点。' },
    ],
    'NVL 内心独白段落；与 ADV 共用同一舞台与背景。',
  ),
  effect('evt-r-flash', 20.2, 'flash', 0.5, 0.4),
  say('evt-r-d6', 20.6, 'narrator', '夜风把她的声音吹得很远，又轻轻送回到耳边。', 2.4),
  variable('evt-r-love', 23.2, 'v-aff-akari', 'add', 3),
  say('evt-r-d7', 23.5, 'akari', '明天……也一起回家吧？', 2.1),
];

// ------------------------------------------------------------------------------------------------
// Stage 3 — 雨夜 · 旧校舍（雫线）
// ------------------------------------------------------------------------------------------------

const rainEvents: StageEvent[] = [
  audio('evt-s-bgm', 0, 'bgm', 'bgm-night-rain', { duration: 4, volume: 0.78, fadeIn: 1.6, fadeOut: 1.2, loop: true }),
  ui('evt-s-tag', 0.4, 'ui-rain-tag', 'ui_rain_tag', 0.22, 0.16, 0.6, 'slide_down', 0.5, 0.1),
  audio('evt-s-thunder1', 0.8, 'sfx', 'sfx-thunder', { duration: 3.4, volume: 0.58 }),
  show('evt-s-shizuku', 1.1, 'sprite-shizuku-normal', 'sprite_shizuku', { x: 0.37, y: 0.73, scale: 0.9, entrance: 'fade', entranceDuration: 0.9, intensity: 0.2, zorder: 20 }),
  say('evt-s-d1', 1.6, 'narrator', '雨把旧校舍的轮廓泡得发软，只有檐下那盏灯还醒着。', 2.5),
  say('evt-s-d2', 4.2, 'shizuku', '……你来了。', 1.6),
  say('evt-s-d3', 5.9, 'me', '你一直在这里等？', 1.5),
  say('evt-s-d4', 7.5, 'shizuku', '嗯。因为我知道，你会来。', 2.2),
  effect('evt-s-zoom', 9.6, 'zoom', 1.4, 0.3),
  show('evt-s-shizuku-smile', 9.8, 'sprite-shizuku-smile', 'sprite_shizuku', { x: 0.37, y: 0.73, scale: 0.9, entrance: 'fade', entranceDuration: 0.5, intensity: 0.2, zorder: 20 }),
  audio('evt-s-chime', 10.2, 'sfx', 'sfx-chime', { duration: 2.4, volume: 0.32 }),
  say('evt-s-d5', 10.6, 'shizuku', '和明里约好了吗？……不，不用回答。', 2.3),
  say('evt-s-d6', 13.0, 'shizuku', '我只是有点羡慕她，能那么坦率地把你叫住。', 2.8),
  effect('evt-s-flash', 15.8, 'flash', 0.45, 0.55, '闪电与远雷同时触发。'),
  audio('evt-s-thunder2', 15.85, 'sfx', 'sfx-thunder', { duration: 3.4, volume: 0.78 }),
  nvl(
    'evt-s-nvl',
    16.5,
    7.0,
    '旧校舍 · 雨夜',
    [
      { characterId: 'shizuku_nvl', text: '雨声把每一句话都拉得很长。' },
      { characterId: 'narrator_nvl', text: '她低下头，指尖轻轻碰了碰伞柄。' },
      { characterId: 'shizuku_nvl', text: '如果这条路可以一直走下去——我大概，就不会再害怕明天了。' },
    ],
    '雨夜中的 NVL 段落；使用三行文字形成复古全屏页。',
  ),
  say('evt-s-d7', 23.7, 'me', '……回去吧。伞，我来撑。', 1.5),
  say('evt-s-d8', 25.3, 'shizuku', '好。', 1.6),
  variable('evt-s-love', 26.9, 'v-aff-shizuku', 'add', 3),
  choice('evt-s-choice', 27.4, 4.5, '屋檐下，你伸出手——', [
    opt('opt-hand', '牵住她的手', 'stage-morning', [
      { variableId: 'v-aff-shizuku', op: 'add', value: 2 },
      { variableId: 'v-remembered-rain', op: 'set', value: true },
    ], 'affection_shizuku >= 6'),
    opt('opt-umbrella', '把伞递给她', 'stage-morning', [
      { variableId: 'v-aff-shizuku', op: 'add', value: 1 },
    ]),
  ]),
];

// ------------------------------------------------------------------------------------------------
// Stage 4 — 尾声 · 晨光未央
// ------------------------------------------------------------------------------------------------

const morningEvents: StageEvent[] = [
  audio('evt-m-bgm', 0, 'bgm', 'bgm-after-school', { duration: 4, volume: 0.62, fadeIn: 2.0, fadeOut: 1.5, loop: true }),
  effect('evt-m-letterbox', 0.2, 'letterbox', 7.0, 0.7, '开场电影黑边，随标题出现。'),
  ui('evt-m-card', 0.5, 'ui-ending-card', 'ui_ending_card', 0.5, 0.33, 0.78, 'fade', 1.1, 0.3),
  say('evt-m-d1', 1.4, 'narrator', '雨停的时候，天边刚好亮起一条很细的金线。', 2.8),
  hide('evt-m-hidecard', 4.7, 'ui_ending_card', 'ui', 'dissolve'),
  show('evt-m-akari', 4.9, 'sprite-akari-smile', 'sprite_akari', { x: 0.7, y: 0.72, scale: 0.86, entrance: 'slide_left', entranceDuration: 0.8, intensity: 0.12, zorder: 20 }),
  show('evt-m-shizuku', 5.3, 'sprite-shizuku-smile', 'sprite_shizuku', { x: 0.3, y: 0.73, scale: 0.86, entrance: 'slide_right', entranceDuration: 0.8, intensity: 0.12, zorder: 20 }),
  say('evt-m-d2', 6.0, 'akari', '早啊。昨晚的雨，好像把什么都洗干净了。', 2.3),
  say('evt-m-d3', 8.4, 'shizuku', '嗯。包括那些没说出口的话。', 2.2),
  effect('evt-m-zoom', 10.8, 'zoom', 1.8, 0.25),
  say('evt-m-d4', 11.1, 'narrator', '晨光落在她们肩上，像一封终于寄到的信。', 2.2),
  say('evt-m-d5', 13.4, 'me', '……我们走吧。', 1.8),
  say('evt-m-d6', 15.3, 'akari', '嗯！新的早晨，开始了。', 2.0),
  effect('evt-m-flash', 17.5, 'flash', 0.6, 0.3),
];

function makeStage(
  id: string,
  name: string,
  label: string,
  description: string,
  backgroundAssetId: string,
  transition: TransitionName,
  duration: number,
  events: StageEvent[],
  nextStageId: string | null,
  graph: { x: number; y: number },
): Stage {
  return {
    id,
    name,
    label,
    description,
    backgroundAssetId,
    transition,
    duration,
    events: events.slice().sort((a, b) => a.start - b.start),
    nextStageId,
    graph,
    createdAt: Date.parse(CREATED),
    updatedAt: Date.parse(CREATED),
  };
}

export function createSeedProject(): ProjectType {
  return {
    schemaVersion: 1,
    id: 'project-rain-letter',
    name: '雨停之后',
    subtitle: 'A LETTER AFTER THE RAIN',
    author: 'StageLab Demo',
    resolution: { width: 1920, height: 1080 },
    startStageId: 'stage-classroom',
    assets: DEMO_ASSETS.map((a) => ({ ...a })),
    characters: characters.map((c) => ({ ...c })),
    variables: variables.map((v) => ({ ...v })),
    stages: [
      makeStage(
        'stage-classroom',
        '序章 · 黄昏教室',
        'stage_classroom_dusk',
        '放学后的教室，章节卡、BGM、立绘与一段插入式 NVL 独白，最后进入路线选择。',
        'bg-classroom',
        'fade',
        28.5,
        classroomEvents,
        null,
        { x: 50, y: 190 },
      ),
      makeStage(
        'stage-rooftop',
        '天台 · 月与夜风',
        'stage_rooftop_night',
        '明里线：月夜天台上的告白与 NVL 真心话。',
        'bg-rooftop',
        'fade',
        27,
        rooftopEvents,
        'stage-morning',
        { x: 390, y: 50 },
      ),
      makeStage(
        'stage-rain',
        '雨夜 · 旧校舍',
        'stage_rain_street',
        '雫线：雨夜旧校舍的等待，NVL 段落与条件选项。',
        'bg-rain',
        'fade',
        32,
        rainEvents,
        null,
        { x: 390, y: 330 },
      ),
      makeStage(
        'stage-morning',
        '尾声 · 晨光未央',
        'stage_morning_gate',
        '两条路线汇合后的清晨，黑边、标题卡与两人同框。',
        'bg-morning',
        'fade',
        20,
        morningEvents,
        null,
        { x: 770, y: 190 },
      ),
    ],
    customFiles: [
      {
        id: 'file-author-note',
        name: 'author_note.rpy',
        content: [
          '# 手写脚本示例：这个文件不会由 StageLab 自动生成，也不会被覆盖。',
          '# 你可以在「脚本」页直接编辑它，或新建自己的 .rpy 文件。',
          '',
          '# 为舞台演出准备的自定义转场：比默认 fade 更慢一些。',
          'define stage_slow_fade = Fade(0.8, 0.3, 0.8)',
          '',
          '# 用法示例（可在任意舞台的「背景切换」中手动引用）：',
          '#   scene expression "bg/rooftop_night.svg" with stage_slow_fade',
          '',
        ].join('\n'),
        createdAt: Date.parse(CREATED),
        updatedAt: Date.parse(CREATED),
      },
    ],
    scriptOverrides: {},
    features: [
      {
        id: 'feature-achievements',
        name: '成就浏览库',
        description: '查看已解锁 / 未解锁的成就。解锁条件来自工程变量，未解锁时显示提示文字。',
        kind: 'achievements',
        achievements: [
          {
            id: 'ach-first-step',
            title: '初次见面',
            description: '在《雨停之后》的世界里迈出第一步。',
            hint: '已达成：开始游戏即可解锁。',
            condition: '',
            steamApiName: 'ACH_FIRST_STEP',
            rare: false,
            iconAssetId: null,
          },
          {
            id: 'ach-after-rain',
            title: '雨停之后',
            description: '完成明里线或雫线，迎来雨停后的清晨。',
            hint: '提示：在序章选择任意一条路线并到达尾声。',
            condition: 'route_akari or route_shizuku',
            steamApiName: 'ACH_AFTER_RAIN',
            rare: false,
            iconAssetId: null,
          },
          {
            id: 'ach-rooftop-wind',
            title: '天台的风',
            description: '和明里一起上了天台。',
            hint: '提示：在序章选择「和明里一起上天台」。',
            condition: 'route_akari',
            steamApiName: 'ACH_ROOFTOP_WIND',
            rare: false,
            iconAssetId: null,
          },
          {
            id: 'ach-old-school',
            title: '旧校舍的等待',
            description: '在雨夜的旧校舍找到了雫。',
            hint: '提示：在序章选择「去旧校舍找雫」。',
            condition: 'route_shizuku',
            steamApiName: 'ACH_OLD_SCHOOL',
            rare: false,
            iconAssetId: null,
          },
          {
            id: 'ach-remembered-rain',
            title: '没有忘记的雨',
            description: '在屋檐下牵住了她的手。',
            hint: '提示：在雨夜舞台提升好感后选择「牵住她的手」。',
            condition: 'remembered_rain',
            steamApiName: 'ACH_REMEMBERED_RAIN',
            rare: true,
            iconAssetId: null,
          },
        ],
        createdAt: Date.parse(CREATED),
        updatedAt: Date.parse(CREATED),
      },
    ],
    uiButtons: [
      {
        id: 'uibtn-achievements',
        name: '成就浏览 按钮',
        stageId: 'stage-classroom',
        uiSetId: 'uiset-default',
        featureId: 'feature-achievements',
        label: '成就浏览',
        x: 0.84,
        y: 0.1,
        width: 320,
        height: 80,
        backgroundColor: '#1b2438',
        hoverColor: '#2c3a56',
        textColor: '#f7f1e6',
        borderColor: '#ff9d72',
        borderWidth: 2,
        radius: 14,
        fontSize: 26,
        visibleCondition: '',
        note: '序章右上角的成就浏览入口（UI 编辑器示例）；可在「界面」页调整或删除。',
        createdAt: Date.parse(CREATED),
        updatedAt: Date.parse(CREATED),
      },
    ],
    uiSets: [makeDefaultUiSet('雨停之后', 'A LETTER AFTER THE RAIN', 'bg-classroom', Date.parse(CREATED))],
    dialogueUi: makeDefaultDialogueUiSettings(),
    opening: makeDefaultOpening(true, Date.parse(CREATED)),
    steam: { appId: '' },
    typography: { advFontId: null, nvlFontId: null },
    nvlRetro: true,
    createdAt: CREATED,
    updatedAt: CREATED,
  };
}

/** Project used by "新建空白工程": 1 stage, no events, starter characters and variables. */
export function createBlankProject(name = '未命名工程'): ProjectType {
  const now = new Date().toISOString();
  return {
    schemaVersion: 1,
    id: `project-${Date.now().toString(36)}`,
    name,
    subtitle: 'A NEW STORY',
    author: '',
    resolution: { width: 1920, height: 1080 },
    startStageId: 'stage-opening',
    assets: [],
    characters: [
      { id: 'narrator', displayName: '旁白', color: '#cfd5e6', kind: 'adv', isNarrator: true },
      { id: 'narrator_nvl', displayName: '旁白', color: '#cfd5e6', kind: 'nvl', isNarrator: true },
      { id: 'me', displayName: '我', color: '#c7d2fe', kind: 'adv' },
    ],
    variables: [],
    stages: [
      {
        id: 'stage-opening',
        name: '开场 · 新舞台',
        label: 'stage_opening',
        description: '从这里开始搭建你的第一幕。',
        backgroundAssetId: null,
        transition: 'fade',
        duration: 20,
        events: [],
        nextStageId: null,
        graph: { x: 120, y: 160 },
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    ],
    customFiles: [],
    scriptOverrides: {},
    features: [],
    uiButtons: [],
    uiSets: [makeDefaultUiSet(name, 'A NEW STORY', null, Date.parse(now))],
    dialogueUi: makeDefaultDialogueUiSettings(),
    opening: makeDefaultOpening(false, Date.parse(now)),
    steam: { appId: '' },
    typography: { advFontId: null, nvlFontId: null },
    nvlRetro: true,
    createdAt: now,
    updatedAt: now,
  };
}

export type { Project as ProjectType };
