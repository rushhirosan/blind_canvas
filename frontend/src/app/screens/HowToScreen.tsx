/** 初回チュートリアル（REQ-UI-003 / AC-UI-003-01）。 */

export const HOWTO_SEEN_KEY = 'blind-canvas:howto-seen';

export function hasSeenHowTo(): boolean {
  try {
    return localStorage.getItem(HOWTO_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function markHowToSeen(): void {
  try {
    localStorage.setItem(HOWTO_SEEN_KEY, '1');
  } catch {
    // private mode 等では記憶できないが、説明自体は毎回見られる。
  }
}

type Props = {
  onContinue: () => void;
  onBack: () => void;
};

export function HowToScreen({ onContinue, onBack }: Props) {
  const continueAndRemember = () => {
    markHowToSeen();
    onContinue();
  };

  return (
    <section aria-labelledby="howto-title">
      <h2 id="howto-title">遊び方</h2>
      <p>
        <strong>正解の絵を見ながら、声で図形を指示します。</strong>
        あなたが描いた作品は最後まで見えません。結果発表で正解とのギャップを楽しんでください。
      </p>

      <h3>ルール</h3>
      <ul>
        <li>モードは Classic（正解は見える／作品は見えない）</li>
        <li>初回のおすすめ設定は Normal・60秒</li>
        <li>
          <strong>1回の発話で1つの指示だけ</strong>（「と」でつなぐ複数指示は受け付けません）
        </li>
        <li>音声プレイでは、描画指示が外部の音声認識サービスへ送信されます（同意が必要）</li>
      </ul>

      <h3>発話例</h3>
      <dl className="howto-examples">
        <div>
          <dt>描画</dt>
          <dd>「真ん中に赤い丸を描いて」「左に黒い縦の線」</dd>
        </div>
        <div>
          <dt>修正</dt>
          <dd>「少し小さくして」「右に動かして」「最後の図形を青くして」</dd>
        </div>
        <div>
          <dt>終了</dt>
          <dd>「完成」「終わり」</dd>
        </div>
      </dl>

      <p className="hint">
        マイクへの送信同意は設定画面で確認します（省略できません）。この説明はホームの「遊び方」からいつでも再表示できます。
      </p>

      <div className="actions">
        <button type="button" onClick={onBack}>
          戻る
        </button>
        <button type="button" className="primary" onClick={continueAndRemember} autoFocus>
          設定へ進む
        </button>
      </div>
    </section>
  );
}
