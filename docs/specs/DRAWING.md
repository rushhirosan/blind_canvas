# DRAWING — 機能仕様 v0.3.0

優先度: P0（原文内のP1/P2は除く）。MUSTは当該機能の必須条件。

## 要件と受け入れ条件

### REQ-DR-001 — 描画モデル

**MUST:** 正規化した正方形座標系と固定パレット、図形制約を用いる。

```gherkin
# AC-DR-001-01
Given 赤い円の中心が(0.5,0.5)で幅0.3
When SVGに描画する
Then 中心は(500,500)で半径は150になる
```

### REQ-DR-002 — 配置と境界

**MUST:** 辞書と境界規則に従い、相対配置が収まらなければ拒否する。

```gherkin
# AC-DR-002-01
Given 直前の図形がない
When その上に赤い三角形を追加する
Then エラーを返し作品を変更しない
```

## 詳細仕様（v0.1.0より移管）

## 5. 描画モデル

### 5.1 座標系

- SVG `viewBox="0 0 1000 1000"`。原点は左上。xは右、yは下に増加。
- 内部データは 0〜1 の正規化座標。x,y は図形の中心。w,h は幅と高さ。
- 描画時のみ1000倍して変換。SVGは白背景、枠線なし、塗りつぶしあり（line以外）。
- 描画順は追加順（後の図形が前面）。ID はランダムまたは単調増加で一意。
- お題・作品は同じ型、同じ描画関数を使う。

### 5.2 データ型（TypeScript）

```ts
type ShapeType = 'circle' | 'rectangle' | 'triangle' | 'line';
type Color = 'red' | 'blue' | 'yellow' | 'green' | 'orange' |
  'purple' | 'pink' | 'brown' | 'black' | 'white' | 'gray' |
  'beige' | 'skyblue';
type Shape = {
  id: string;
  type: ShapeType;
  color: Color;
  x: number; y: number;
  w: number; h: number;
  rotation: 0 | 90 | 180 | 270;
};
type Difficulty = 'easy' | 'normal' | 'hard' | 'expert';
type Stage = {
  id: string;
  title: string; // 結果画面では補足表示（見出しにしない）。プレイ中は原則表示しない。共有PNGには含める
  difficulty: Difficulty;
  shapes: Shape[]; // 配列順 = 描画順
};
type Mode = 'practice' | 'classic' | 'memory' | 'full-blind';
type GameConfig = {
  mode: Mode;
  stageId: string;
  observeSeconds: number;
  drawSeconds: number;
  custom: boolean;
};
```

- 円は w=h。三角形は正面上向き、指定された回転を適用。線は中心を通る水平線を基準とし、w=長さ、h=線幅、回転は0/90のみ。矩形は任意の幅・高さを許可。
- サイズは原則0.05〜0.8、線幅は0.01〜0.04。回転後の外接矩形が描画域を超える場合は中心をクランプする。相対配置が収まらないときはエラーとし、暗黙に位置をずらさない。
- 白い図形は背景と見分けにくいため初期ステージでは使用しない。

### 5.3 カラーパレット（固定）

| 色 | ID | HEX |
|---|---|---|
| 赤 | red | #E5484D |
| 青 | blue | #3979D8 |
| 黄 | yellow | #F4CA45 |
| 緑 | green | #51A46B |
| オレンジ | orange | #F28C45 |
| 紫 | purple | #9671C7 |
| ピンク | pink | #E887B3 |
| 茶 | brown | #895D43 |
| 黒 | black | #222222 |
| 白 | white | #FFFFFF |
| 灰 | gray | #9299A1 |
| ベージュ | beige | #E5C5A1 |
| 水色 | skyblue | #8CC9E8 |

### 5.4 位置・サイズの共通辞書

位置は9分割を基本とする。左/中央/右の x は 0.2/0.5/0.8、上/中央/下の y は 0.2/0.5/0.8。「左」は(0.2,0.5)、「右上」は(0.8,0.2)。「上部」は(0.5,0.2)。

| サイズ | 数値（幅・高さの基準） |
|---|---:|
| とても小さい | 0.10 |
| 小さい | 0.18 |
| 普通 / 未指定 | 0.30 |
| 大きい | 0.45 |
| とても大きい | 0.60 |

- 「横長」: w=基準×1.4、h=基準×0.7。「縦長」は逆。円には適用不可。
- 「その上 / 下 / 左 / 右」: 直前の図形の外接矩形に接する位置。直前図形の中心から両図形の半径相当分を加減算する。
- 「少し右へ」などの相対移動は0.05、「右へ」は0.15。
- 「少し大きく / 小さく」は倍率1.2 / 0.8、「大きく / 小さく」は1.5 / (1/1.5)。
- お題の図形はこの辞書と操作で再現可能な座標・サイズに設計する。任意座標の厳密一致を要求しない。
