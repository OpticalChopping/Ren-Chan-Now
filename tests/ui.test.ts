import { describe, expect, it } from 'vitest';
import {
  aspectLabel,
  buttonCssStyle,
  buttonRect,
  buttonSvg,
  buttonSvgAssetPath,
  buttonSvgFrameBorder,
  clampButtonCenter,
  clampButtonSize,
  featureScreenName,
  normalizeHexColor,
  stageUiScreenName,
} from '../src/lib/ui';

describe('UI 编辑器辅助', () => {
  it('比例标签与颜色规范化', () => {
    expect(aspectLabel(320, 80)).toBe('4:1');
    expect(aspectLabel(88, 88)).toBe('1:1');
    expect(aspectLabel(420, 96)).toBe('4.38 : 1');
    expect(aspectLabel(88, 88)).toBe('1:1');
    expect(normalizeHexColor('#ABC', '#000000')).toBe('#aabbcc');
    expect(normalizeHexColor('#1b2438', '#000000')).toBe('#1b2438');
    expect(normalizeHexColor('red', '#123456')).toBe('#123456');
    expect(normalizeHexColor(undefined, '#123456')).toBe('#123456');
  });

  it('尺寸被夹在允许范围，按钮始终留在 1920×1080 画布内', () => {
    expect(clampButtonSize(10, 9999)).toEqual({ width: 48, height: 600 });
    expect(clampButtonSize(4000, 10)).toEqual({ width: 1600, height: 32 });
    const center = clampButtonCenter({ x: 0, y: 1, width: 320, height: 80 });
    expect(center.x).toBeCloseTo(320 / 2 / 1920, 4);
    expect(center.y).toBeCloseTo(1 - 80 / 2 / 1080, 4);
    const rect = buttonRect({ x: 0.5, y: 0.5, width: 320, height: 80 });
    expect(rect.left).toBe(800);
    expect(rect.top).toBe(500);
    expect(rect.right).toBe(1120);
    expect(rect.bottom).toBe(580);
  });

  it('9-slice SVG 背景使用设计颜色，圆角 / 描边被夹紧', () => {
    const idle = buttonSvg(
      {
        id: 'btn-1',
        backgroundColor: '#1b2438',
        hoverColor: '#2c3a56',
        borderColor: '#ff9d72',
        borderWidth: 2,
        radius: 14,
      },
      'idle',
    );
    expect(idle).toContain('<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96"');
    expect(idle).toContain('rx="14"');
    expect(idle).toContain('fill="#1b2438"');
    expect(idle).toContain('stroke="#ff9d72"');
    const hover = buttonSvg(
      {
        id: 'btn-1',
        backgroundColor: '#1b2438',
        hoverColor: '#2c3a56',
        borderColor: '#ff9d72',
        borderWidth: 99,
        radius: 999,
      },
      'hover',
    );
    expect(hover).toContain('fill="#2c3a56"');
    expect(hover).toContain('stroke-width="6"');
    expect(hover).toContain('rx="32"');
    expect(buttonSvgFrameBorder({ radius: 14, borderWidth: 2 })).toBe(18);
    expect(buttonSvgFrameBorder({ radius: 999, borderWidth: 99 })).toBeLessThanOrEqual(42);
  });

  it('预览样式、Ren\'Py screen / 资源名称保持同步', () => {
    const style = buttonCssStyle({
      backgroundColor: '#ABC',
      hoverColor: '#2c3a56',
      textColor: '#f7f1e6',
      borderColor: '#ff9d72',
      borderWidth: 2,
      radius: 14,
      fontSize: 26,
    });
    expect(style.backgroundColor).toBe('#aabbcc');
    expect(style['--ui-btn-hover-bg' as keyof typeof style]).toBe('#2c3a56');
    expect(style.borderRadius).toBe('14px');
    expect(featureScreenName({ id: 'feature-achievements' })).toBe('stagelab_feature_feature_achievements');
    expect(stageUiScreenName({ label: 'stage-classroom dusk', id: 'x' })).toBe('stagelab_ui_stage_classroom_dusk');
    expect(buttonSvgAssetPath({ id: 'uibtn-achievements' }, 'idle')).toBe('ui/generated/stagelab_button_uibtn_achievements_idle.svg');
    expect(buttonSvgAssetPath({ id: 'uibtn-achievements' }, 'hover')).toContain('_hover.svg');
  });
});
