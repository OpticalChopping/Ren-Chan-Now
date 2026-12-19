import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  LOG_LIMIT,
  addLog,
  clearLogs,
  formatConsoleArgs,
  formatLogReport,
  getLogStats,
  getLogs,
  subscribeLogs,
} from '../src/lib/logger';

describe('logger ring buffer', () => {
  beforeEach(() => {
    clearLogs();
  });

  it('adds entries, returns a new snapshot and notifies subscribers', () => {
    const before = getLogs();
    const listener = vi.fn();
    const unsubscribe = subscribeLogs(listener);
    const entry = addLog('error', 'console', '第一行', '堆栈信息');
    const after = getLogs();
    expect(after).not.toBe(before);
    expect(after).toHaveLength(1);
    expect(after[0]).toMatchObject({ level: 'error', source: 'console', message: '第一行', detail: '堆栈信息' });
    expect(entry.id).toBeTruthy();
    expect(listener).toHaveBeenCalledTimes(1);
    expect(getLogStats()).toEqual({ total: 1, errors: 1, warnings: 0 });
    unsubscribe();
  });

  it('caps the buffer at LOG_LIMIT and keeps the newest entries', () => {
    for (let i = 0; i < LOG_LIMIT + 5; i++) addLog('info', 'app', `line-${i}`);
    const logs = getLogs();
    expect(logs).toHaveLength(LOG_LIMIT);
    expect(logs[logs.length - 1].message).toBe(`line-${LOG_LIMIT + 4}`);
    expect(logs[0].message).toBe('line-5');
    expect(getLogStats().total).toBe(LOG_LIMIT);
  });

  it('formats console arguments (strings, errors, objects)', () => {
    expect(formatConsoleArgs(['hello', 3, { a: 1 }])).toEqual({
      message: 'hello',
      detail: '3\n{\n  "a": 1\n}',
    });
    const err = new Error('boom');
    const formatted = formatConsoleArgs([err, 'extra']);
    expect(formatted.message).toBe('Error: boom');
    expect(formatted.detail).toContain('Error: boom');
    expect(formatted.detail).toContain('extra');
    expect(formatConsoleArgs([])).toEqual({ message: '(无参数)' });
  });

  it('formats an export report with metadata and server logs', () => {
    addLog('warn', 'console', '警告消息', '详情一\n详情二');
    addLog('error', 'runtime', '运行错误');
    const text = formatLogReport({
      meta: [
        ['页面', 'http://127.0.0.1:4173/'],
        ['主题', 'dark'],
      ],
      serverLogs: [{ time: '2026-12-16T17:20:30.000Z', level: 'info', message: 'server started' }],
      generatedAt: new Date('2026-12-16T17:21:00.000Z'),
    });
    expect(text).toContain("Ren'Py StageLab 诊断日志");
    expect(text).toContain('生成时间：2026-12-16T17:21:00.000Z');
    expect(text).toContain('页面：http://127.0.0.1:4173/');
    expect(text).toContain('==== 前端日志（2 条）====');
    expect(text).toContain('[WARN] [console] 警告消息');
    expect(text).toContain('[ERROR] [runtime] 运行错误');
    expect(text).toContain('==== 后端日志（1 条）====');
    expect(text).toContain('[INFO] server started');
    expect(text).toContain('==== 日志结束 ====');
  });

  it('clears entries and stats and notifies subscribers', () => {
    addLog('error', 'app', 'x');
    const listener = vi.fn();
    const unsubscribe = subscribeLogs(listener);
    clearLogs();
    expect(getLogs()).toHaveLength(0);
    expect(getLogStats()).toEqual({ total: 0, errors: 0, warnings: 0 });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
  });
});
