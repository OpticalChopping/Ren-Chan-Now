import { describe, expect, it } from 'vitest';
import { evaluateCondition, evaluateExpression, validateExpression } from '../src/lib/expr';

describe('条件表达式求值器', () => {
  const scope = { affection_akari: 5, affection_shizuku: 4, route_akari: false, name: 'shizuku', True: true };

  it('比较与逻辑运算', () => {
    expect(evaluateCondition('affection_akari >= 5', scope)).toBe(true);
    expect(evaluateCondition('affection_shizuku > 6', scope)).toBe(false);
    expect(evaluateCondition('affection_akari >= 3 and not route_akari', scope)).toBe(true);
    expect(evaluateCondition('route_akari or affection_shizuku == 4', scope)).toBe(true);
    expect(evaluateCondition('name == "shizuku"', scope)).toBe(true);
    expect(evaluateCondition('affection_akari + 1 >= 6', scope)).toBe(true);
    expect(evaluateCondition('(affection_akari - 1) * 2 == 8', scope)).toBe(true);
  });

  it('支持白名单函数与 in', () => {
    expect(evaluateExpression('max(1, 5, 3)', scope).value).toBe(5);
    expect(evaluateExpression('abs(-4) + 1', scope).value).toBe(5);
    expect(evaluateCondition('"shi" in name', scope)).toBe(true);
  });

  it('空条件为真，错误表达式可诊断', () => {
    expect(evaluateCondition('', scope)).toBe(true);
    const bad = validateExpression('affection_akari >=', scope);
    expect(bad.ok).toBe(false);
    expect(bad.error).toBeTruthy();
    expect(evaluateCondition('affection_akari >=', scope)).toBe(false);
    expect(evaluateExpression('malicious()', scope).ok).toBe(false);
  });

  it('缺少变量时不抛异常', () => {
    const result = evaluateExpression('unknown_variable > 2', scope);
    expect(result.ok).toBe(true);
    expect(evaluateCondition('unknown_variable > 2', scope)).toBe(false);
  });
});
