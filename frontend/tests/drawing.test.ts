import { describe, expect, it } from 'vitest';
import { resolveDimensions } from '../src/domain/drawing/dimensions';
import { clampCenter, halfExtent } from '../src/domain/drawing/geometry';
import { placeAbsolute, placeRelative } from '../src/domain/drawing/placement';
import { shapeToSvg } from '../src/domain/drawing/svg';
import type { Shape } from '../src/domain/drawing/types';
import { validateShape, validateStage } from '../src/domain/drawing/validate';

const shape = (over: Partial<Shape> = {}): Shape => ({
  id: 's1',
  type: 'rectangle',
  color: 'red',
  x: 0.5,
  y: 0.5,
  w: 0.3,
  h: 0.3,
  rotation: 0,
  ...over,
});

describe('REQ-DR-001 SVG変換', () => {
  it('AC-DR-001-01: 赤い円の中心(0.5,0.5)・幅0.3は中心(500,500)・半径150になる', () => {
    const p = shapeToSvg(shape({ type: 'circle' }));
    expect(p).toEqual({ tag: 'circle', cx: 500, cy: 500, r: 150, fill: '#E5484D' });
  });

  it('矩形は中心基準で、回転は中心まわりのtransformになる', () => {
    expect(shapeToSvg(shape({ w: 0.2, h: 0.1, rotation: 90 }))).toEqual({
      tag: 'rect',
      x: 400,
      y: 450,
      width: 200,
      height: 100,
      fill: '#E5484D',
      transform: 'rotate(90 500 500)',
    });
  });

  it('三角形は正面上向きで頂点が上辺中央にある', () => {
    const p = shapeToSvg(shape({ type: 'triangle' }));
    expect(p).toMatchObject({ tag: 'polygon', points: '500,350 350,650 650,650' });
  });

  it('線は w=長さ, h=線幅の矩形になる', () => {
    expect(shapeToSvg(shape({ type: 'line', w: 0.4, h: 0.02 }))).toMatchObject({
      tag: 'rect',
      x: 300,
      y: 490,
      width: 400,
      height: 20,
    });
  });
});

describe('REQ-DR-001 サイズ辞書', () => {
  it('円は w=h、横長は w×1.4・h×0.7', () => {
    expect(resolveDimensions('circle', 's')).toEqual({ ok: true, value: { w: 0.18, h: 0.18, rotation: 0 } });
    expect(resolveDimensions('rectangle', 'm', 'wide')).toEqual({
      ok: true,
      value: { w: 0.42, h: 0.21, rotation: 0 },
    });
  });

  it('円への縦長・横長は拒否する', () => {
    const r = resolveDimensions('circle', 'm', 'wide');
    expect(r.ok).toBe(false);
  });

  it('線は線幅固定で、縦は90度回転になる', () => {
    expect(resolveDimensions('line', 'm', 'tall')).toEqual({
      ok: true,
      value: { w: 0.3, h: 0.02, rotation: 90 },
    });
  });

  it('上限0.8を超える横長（とても大きい×1.4）は拒否する', () => {
    const r = resolveDimensions('rectangle', 'xl', 'wide');
    expect(r.ok).toBe(false);
  });
});

describe('REQ-DR-002 配置と境界', () => {
  it('外接矩形がはみ出す絶対配置は中心をクランプする', () => {
    // 右下(0.8,0.8)に幅0.6の矩形 → 中心は0.7までに収まる
    expect(placeAbsolute({ w: 0.6, h: 0.6, rotation: 0 }, 'bottom-right')).toEqual({ x: 0.7, y: 0.7 });
  });

  it('90度回転では外接矩形の縦横が入れ替わる', () => {
    expect(halfExtent({ w: 0.4, h: 0.2, rotation: 90 })).toEqual({ hx: 0.1, hy: 0.2 });
    expect(clampCenter({ w: 0.4, h: 0.2, rotation: 90 }, 0.5, 0.05)).toEqual({ x: 0.5, y: 0.2 });
  });

  it('AC-DR-002-01: 直前の図形がない相対配置はエラーを返す', () => {
    const r = placeRelative({ w: 0.3, h: 0.3, rotation: 0 }, undefined, 'up');
    expect(r).toMatchObject({ ok: false, error: { code: 'no_reference' } });
  });

  it('相対配置は直前の図形の外接矩形に接する（浮動小数点誤差なし）', () => {
    const ref = shape({ y: 0.5 });
    const r = placeRelative({ w: 0.3, h: 0.3, rotation: 0 }, ref, 'up');
    expect(r).toEqual({ ok: true, value: { x: 0.5, y: 0.2 } });
    const right = placeRelative({ w: 0.1, h: 0.1, rotation: 0 }, ref, 'right');
    expect(right).toEqual({ ok: true, value: { x: 0.7, y: 0.5 } });
  });

  it('相対配置が描画域に収まらない場合は暗黙にずらさず拒否する', () => {
    const ref = shape({ y: 0.2 }); // 上端0.05
    const r = placeRelative({ w: 0.3, h: 0.3, rotation: 0 }, ref, 'up');
    expect(r).toMatchObject({ ok: false, error: { code: 'out_of_bounds' } });
  });
});

describe('図形・ステージ検証', () => {
  it('有効な図形はエラーなし', () => {
    expect(validateShape(shape())).toEqual([]);
  });

  it('範囲外サイズ・円のw≠h・描画域外・線の回転を検出する', () => {
    expect(validateShape(shape({ w: 0.9 }))).not.toEqual([]);
    expect(validateShape(shape({ type: 'circle', w: 0.3, h: 0.2 }))).toContain('図形 s1: 円は w=h');
    expect(validateShape(shape({ x: 0.95 }))).toContain('図形 s1: 外接矩形が描画域外');
    expect(validateShape(shape({ type: 'line', w: 0.3, h: 0.02, rotation: 180 }))).not.toEqual([]);
  });

  it('ステージは図形数・ID重複を検証する', () => {
    const shapes = [shape({ id: 'a' }), shape({ id: 'a' }), shape({ id: 'c' })];
    const errors = validateStage({ id: 't', title: 't', difficulty: 'easy', shapes });
    expect(errors.some((e) => e.includes('重複'))).toBe(true);
    const few = validateStage({ id: 't', title: 't', difficulty: 'normal', shapes });
    expect(few.some((e) => e.includes('図形数'))).toBe(true);
  });
});
