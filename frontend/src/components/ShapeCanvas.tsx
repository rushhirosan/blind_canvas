import { shapeToSvg, VIEW_BOX_SIZE } from '../domain/drawing/svg';
import type { Shape } from '../domain/drawing/types';

type Props = {
  shapes: readonly Shape[];
  /** スクリーンリーダー向けの説明。図形の座標などは含めない。 */
  label: string;
};

/** お題と作品で共通のSVG描画。白背景・枠線なし・追加順に重ねる。 */
export function ShapeCanvas({ shapes, label }: Props) {
  return (
    <svg
      className="shape-canvas"
      viewBox={`0 0 ${VIEW_BOX_SIZE} ${VIEW_BOX_SIZE}`}
      role="img"
      aria-label={label}
    >
      <rect x={0} y={0} width={VIEW_BOX_SIZE} height={VIEW_BOX_SIZE} fill="#FFFFFF" />
      {shapes.map((shape) => {
        const p = shapeToSvg(shape);
        if (p.tag === 'circle') return <circle key={shape.id} cx={p.cx} cy={p.cy} r={p.r} fill={p.fill} />;
        if (p.tag === 'polygon')
          return <polygon key={shape.id} points={p.points} fill={p.fill} transform={p.transform} />;
        return (
          <rect
            key={shape.id}
            x={p.x}
            y={p.y}
            width={p.width}
            height={p.height}
            fill={p.fill}
            transform={p.transform}
          />
        );
      })}
    </svg>
  );
}
