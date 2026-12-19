import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createLineSplitter,
  detectTerminalBackend,
  getTerminalBackend,
  stripAnsi,
} from '../src/lib/terminal';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('terminal client helpers', () => {
  it('strips ANSI sequences and splits streamed chunks into clean lines', () => {
    expect(stripAnsi('\u001b[31merror\u001b[0m plain')).toBe('error plain');
    const lines: string[] = [];
    const splitter = createLineSplitter((line) => lines.push(line));
    splitter.push('\u001b[32mred\u001b[0m');
    splitter.push(' line\r\nsecond\rthird\n\nfour');
    splitter.flush();
    expect(lines).toEqual(['red line', 'second', 'third', 'four']);
  });

  it('falls back to built-ins when /api/session is not a StageLab backend', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('<html>index.html</html>', { status: 200, headers: { 'content-type': 'text/html' } })),
    );
    const info = await detectTerminalBackend(true);
    expect(info.available).toBe(false);
    expect(getTerminalBackend()).toEqual({ available: false });
  });

  it('detects a StageLab launcher backend and keeps the session token private', async () => {
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            app: 'renpy-stagelab',
            token: 'secret-token',
            cwd: 'C:/project',
            platform: 'win32',
            node: 'v24.20.0',
            port: 4173,
            logsFile: 'logs/server.log',
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    );
    vi.stubGlobal('fetch', fetchMock);
    const info = await detectTerminalBackend(true);
    expect(info).toMatchObject({
      available: true,
      cwd: 'C:/project',
      platform: 'win32',
      node: 'v24.20.0',
      port: 4173,
      logsFile: 'logs/server.log',
    });
    expect(JSON.stringify(getTerminalBackend())).not.toContain('secret-token');
    expect(fetchMock).toHaveBeenCalledWith('/api/session', { cache: 'no-store' });
  });
});

