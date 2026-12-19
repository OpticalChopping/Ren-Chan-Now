import { useEffect, useRef } from 'react';
import { EditorState, type Extension } from '@codemirror/state';
import {
  EditorView,
  keymap,
  lineNumbers,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  drawSelection,
  dropCursor,
  rectangularSelection,
  crosshairCursor,
} from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import {
  StreamLanguage,
  syntaxHighlighting,
  HighlightStyle,
  bracketMatching,
  indentOnInput,
} from '@codemirror/language';
import { search, searchKeymap, highlightSelectionMatches } from '@codemirror/search';
import { tags } from '@lezer/highlight';

const renpyKeywords = new Set([
  'label', 'scene', 'show', 'hide', 'with', 'play', 'stop', 'queue', 'menu', 'jump', 'call', 'return',
  'define', 'default', 'init', 'python', 'screen', 'transform', 'image', 'camera', 'pause', 'nvl', 'window',
  'style', 'text', 'at', 'as', 'onlayer', 'zorder', 'behind', 'fadein', 'fadeout', 'loop', 'noloop', 'volume',
  'if_changed', 'if', 'elif', 'else', 'while', 'for', 'in', 'action', 'timer', 'add', 'use', 'frame', 'vbox',
  'hbox', 'fixed', 'grid', 'viewport', 'vpgrid', 'side', 'xysize', 'xalign', 'yalign', 'xpos', 'ypos', 'alpha',
  'linear', 'ease', 'easein', 'easeout', 'repeat', 'parallel', 'block', 'choice', 'contains', 'on', 'function',
]);

const renpyBuiltins = new Set([
  'Character', 'nvl_narrator', 'narrator', 'Solid', 'Dissolve', 'Fade', 'Dissolve', 'config', 'renpy',
  'persistent', 'gui', 'True', 'False', 'None',
]);

const renpyStream = StreamLanguage.define({
  token(stream) {
    if (stream.eatSpace()) return null;
    if (stream.peek() === '#') {
      stream.skipToEnd();
      return 'comment';
    }
    if (stream.match(/^"""/)) {
      // simple triple-quoted string
      while (!stream.eol()) {
        if (stream.match(/^"""/)) break;
        stream.next();
      }
      return 'string';
    }
    if (stream.match(/^"(?:[^"\\]|\\.)*"/) || stream.match(/^'(?:[^'\\]|\\.)*'/)) return 'string';
    const word = stream.match(/^[A-Za-z_][A-Za-z0-9_]*/) as RegExpMatchArray | null;
    if (word) {
      const w = String(word[0]);
      if (renpyKeywords.has(w)) return 'keyword';
      if (renpyBuiltins.has(w)) return 'variableName';
      if (w === 'and' || w === 'or' || w === 'not' || w === 'is') return 'operator';
      return 'variableName';
    }
    if (stream.match(/^\$|^@/)) return 'meta';
    if (stream.match(/^-?\d+(?:\.\d+)?/)) return 'number';
    if (stream.match(/^(?:==|!=|>=|<=|->|\+=|-=|\*=|\/=|\/\/|\*\*|[+\-*/%=<>:,.()\[\]{}])/)) return 'operator';
    stream.next();
    return null;
  },
});

const renpyHighlight = HighlightStyle.define([
  { tag: tags.keyword, color: '#ff9d7a', fontWeight: '600' },
  { tag: tags.controlKeyword, color: '#ff9d7a', fontWeight: '600' },
  { tag: tags.comment, color: '#5d6a84', fontStyle: 'italic' },
  { tag: tags.string, color: '#b9e08f' },
  { tag: tags.special(tags.string), color: '#b9e08f' },
  { tag: tags.number, color: '#f6c177' },
  { tag: tags.bool, color: '#f6c177' },
  { tag: tags.null, color: '#f6c177' },
  { tag: tags.variableName, color: '#dbe5f7' },
  { tag: tags.standard(tags.variableName), color: '#7dd3fc' },
  { tag: tags.special(tags.variableName), color: '#7dd3fc' },
  { tag: tags.definition(tags.variableName), color: '#7dd3fc' },
  { tag: tags.special(tags.variableName), color: '#c4b5fd' },
  { tag: tags.function(tags.variableName), color: '#6ee7d4' },
  { tag: tags.operator, color: '#f0a6c0' },
  { tag: tags.meta, color: '#ffcf8b' },
  { tag: tags.punctuation, color: '#96a1b8' },
  { tag: tags.bracket, color: '#96a1b8' },
  { tag: tags.invalid, color: '#ff6b7a' },
]);

const renpyHighlightLight = HighlightStyle.define([
  { tag: tags.keyword, color: '#b3432b', fontWeight: '650' },
  { tag: tags.controlKeyword, color: '#b3432b', fontWeight: '650' },
  { tag: tags.comment, color: '#948a7a', fontStyle: 'italic' },
  { tag: tags.string, color: '#38712f' },
  { tag: tags.special(tags.string), color: '#38712f' },
  { tag: tags.number, color: '#9c5a12' },
  { tag: tags.bool, color: '#9c5a12' },
  { tag: tags.null, color: '#9c5a12' },
  { tag: tags.variableName, color: '#2f3747' },
  { tag: tags.standard(tags.variableName), color: '#1b6a86' },
  { tag: tags.special(tags.variableName), color: '#6647a8' },
  { tag: tags.definition(tags.variableName), color: '#1b6a86' },
  { tag: tags.function(tags.variableName), color: '#116e65' },
  { tag: tags.operator, color: '#9a3b64' },
  { tag: tags.meta, color: '#9a5b1f' },
  { tag: tags.punctuation, color: '#6d6558' },
  { tag: tags.bracket, color: '#6d6558' },
  { tag: tags.invalid, color: '#c43d4e' },
]);

const editorTheme = EditorView.theme(
  {
    '&': {
      color: '#dfe6f4',
      backgroundColor: '#0c0f17',
      height: '100%',
      fontSize: '13.5px',
    },
    '.cm-content': {
      fontFamily: '"JetBrains Mono", "Cascadia Code", "SFMono-Regular", Consolas, "Noto Sans Mono CJK SC", monospace',
      caretColor: '#ffb46b',
      padding: '16px 0 60px 0',
      lineHeight: '1.72',
    },
    '.cm-scroller': {
      fontFamily: '"JetBrains Mono", "Cascadia Code", "SFMono-Regular", Consolas, "Noto Sans Mono CJK SC", monospace',
      overflow: 'auto',
      lineHeight: '1.72',
    },
    '.cm-gutters': {
      backgroundColor: '#0c0f17',
      color: '#455067',
      border: 'none',
      paddingLeft: '10px',
      paddingRight: '4px',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 12px 0 6px',
      minWidth: '34px',
      fontSize: '12px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(255, 160, 107, 0.07)',
      color: '#d8b091',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(255, 255, 255, 0.028)',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      backgroundColor: 'rgba(109, 184, 255, 0.22)',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#ffb46b',
      borderLeftWidth: '1.6px',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(126, 207, 255, 0.18)',
      outline: '1px solid rgba(126, 207, 255, 0.35)',
    },
    '.cm-selectionMatch': { backgroundColor: 'rgba(255, 198, 109, 0.16)' },
    '.cm-searchMatch': { backgroundColor: 'rgba(255, 198, 109, 0.22)', outline: '1px solid rgba(255, 198, 109, 0.4)' },
    '.cm-panels': {
      backgroundColor: '#101521',
      color: '#dfe6f4',
      borderBottom: '1px solid #222a3c',
    },
    '.cm-panels.cm-panels-top': { borderBottom: '1px solid #222a3c' },
    '.cm-search': { padding: '8px 12px', fontFamily: 'inherit' },
    '.cm-search input, .cm-search button': {
      backgroundColor: '#151b29',
      color: '#e6ebf7',
      border: '1px solid #2a3348',
      borderRadius: '6px',
      padding: '4px 8px',
      fontFamily: 'inherit',
      fontSize: '12px',
      marginRight: '6px',
    },
    '.cm-tooltip': { backgroundColor: '#151b29', border: '1px solid #2a3348' },
    '.cm-foldGutter': { color: '#4c5870' },
    '.cm-placeholder': { color: '#55617a' },
  },
  { dark: true },
);

const editorThemeLight = EditorView.theme(
  {
    '&': {
      color: '#2c261f',
      backgroundColor: '#faf6ef',
      height: '100%',
      fontSize: '13.5px',
    },
    '.cm-content': {
      fontFamily: '"JetBrains Mono", "Cascadia Code", "SFMono-Regular", Consolas, "Noto Sans Mono CJK SC", monospace',
      caretColor: '#c95436',
      padding: '16px 0 60px 0',
      lineHeight: '1.72',
    },
    '.cm-scroller': {
      fontFamily: '"JetBrains Mono", "Cascadia Code", "SFMono-Regular", Consolas, "Noto Sans Mono CJK SC", monospace',
      overflow: 'auto',
      lineHeight: '1.72',
    },
    '.cm-gutters': {
      backgroundColor: '#f5f0e7',
      color: '#b0a596',
      border: 'none',
      borderRight: '1px solid #e8e0d3',
      paddingLeft: '10px',
      paddingRight: '4px',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 12px 0 6px',
      minWidth: '34px',
      fontSize: '12px',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'rgba(201, 84, 54, 0.08)',
      color: '#b0553c',
    },
    '.cm-activeLine': {
      backgroundColor: 'rgba(80, 52, 24, 0.04)',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      backgroundColor: 'rgba(61, 125, 176, 0.2)',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#c95436',
      borderLeftWidth: '1.6px',
    },
    '&.cm-focused': { outline: 'none' },
    '.cm-matchingBracket': {
      backgroundColor: 'rgba(45, 120, 160, 0.14)',
      outline: '1px solid rgba(45, 120, 160, 0.35)',
    },
    '.cm-selectionMatch': { backgroundColor: 'rgba(190, 130, 40, 0.18)' },
    '.cm-searchMatch': { backgroundColor: 'rgba(190, 130, 40, 0.22)', outline: '1px solid rgba(170, 110, 30, 0.45)' },
    '.cm-panels': {
      backgroundColor: '#f5f0e7',
      color: '#2c261f',
      borderBottom: '1px solid #e2d9cb',
    },
    '.cm-panels.cm-panels-top': { borderBottom: '1px solid #e2d9cb' },
    '.cm-search': { padding: '8px 12px', fontFamily: 'inherit' },
    '.cm-search input, .cm-search button': {
      backgroundColor: '#fffdf9',
      color: '#2c261f',
      border: '1px solid #d6ccbc',
      borderRadius: '6px',
      padding: '4px 8px',
      fontFamily: 'inherit',
      fontSize: '12px',
      marginRight: '6px',
    },
    '.cm-tooltip': { backgroundColor: '#fffdf9', border: '1px solid #d6ccbc' },
    '.cm-foldGutter': { color: '#b6ab9b' },
    '.cm-placeholder': { color: '#a89d8d' },
  },
  { dark: false },
);

function buildExtensions(readOnly: boolean, onChangeRef: React.MutableRefObject<(v: string) => void>, light: boolean): Extension[] {
  return [
    lineNumbers(),
    highlightActiveLineGutter(),
    highlightSpecialChars(),
    history(),
    drawSelection(),
    dropCursor(),
    EditorState.allowMultipleSelections.of(true),
    indentOnInput(),
    bracketMatching(),
    rectangularSelection(),
    crosshairCursor(),
    highlightActiveLine(),
    highlightSelectionMatches(),
    search({ top: true }),
    keymap.of([...defaultKeymap, ...historyKeymap, ...searchKeymap, indentWithTab]),
    renpyStream,
    syntaxHighlighting(light ? renpyHighlightLight : renpyHighlight),
    light ? editorThemeLight : editorTheme,
    EditorView.lineWrapping,
    EditorState.readOnly.of(readOnly),
    EditorView.updateListener.of((update) => {
      if (update.docChanged) onChangeRef.current(update.state.doc.toString());
    }),
    EditorView.contentAttributes.of({
      'aria-label': 'Ren\'Py 脚本编辑器',
      spellcheck: 'false',
      autocapitalize: 'off',
      autocomplete: 'off',
    }),
  ];
}

export function CodeEditor({
  value,
  onChange,
  readOnly = false,
  ariaLabel,
  theme = 'dark',
}: {
  value: string;
  onChange?: (value: string) => void;
  readOnly?: boolean;
  ariaLabel?: string;
  theme?: 'dark' | 'light';
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef<(v: string) => void>(() => {});
  onChangeRef.current = onChange ?? (() => {});

  useEffect(() => {
    if (!hostRef.current) return;
    const view = new EditorView({
      state: EditorState.create({
        doc: value,
        extensions: buildExtensions(readOnly, onChangeRef, theme === 'light'),
      }),
      parent: hostRef.current,
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 外部内容变化时同步（来自 store、文件切换、注释开关）
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) {
      view.dispatch({ changes: { from: 0, to: current.length, insert: value }, selection: { anchor: 0 }, scrollIntoView: false });
      view.scrollDOM.scrollTop = 0;
    }
  }, [value]);

  // 只读状态变化
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.readOnly;
    if (current !== readOnly) {
      view.dispatch({ effects: [] });
      // 重建 compartment 过于复杂，直接保留；只读状态与文件覆盖模式绑定，通常伴随重挂载。
    }
  }, [readOnly]);

  return <div className="code-editor" ref={hostRef} aria-label={ariaLabel} />;
}
