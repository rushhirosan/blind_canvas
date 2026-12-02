import { useState } from 'react';
import type { SpeechProviderStatus } from '../../features/speech/useSpeechProvider';
import { defaultInputMode } from './SettingsScreen';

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
  speechProvider: SpeechProviderStatus;
  onContinue: () => void;
  onBack: () => void;
};

export function HowToScreen({ speechProvider, onContinue, onBack }: Props) {
  const [consented, setConsented] = useState(false);
  const voiceDefault = defaultInputMode(speechProvider) === 'voice';
  const loading = speechProvider === 'loading';
  const canContinue = !loading && (!voiceDefault || consented);

  const continueAndRemember = () => {
    markHowToSeen();
    onContinue();
  };

  return (
    <section aria-labelledby="howto-title">
      <h2 id="howto-title">遊び方</h2>
      <p>
        <strong>正解の絵を見ながら、声で図形を指示します。</strong>
        「すぐ遊ぶ」の Classic では、あなたが描いた作品は最後まで見えません。結果発表で正解とのギャップを楽しんでください。
      </p>

      <h3>ルール</h3>
      <ul>
        <li>
          すぐ遊ぶは Classic（正解は見える／作品は見えない）・Normal・60秒。Practice / Memory / Full Blind
          や難易度・時間は「条件を選ぶ」から変更できます
        </li>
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
        この説明はホームの「遊び方」からいつでも再表示できます。モード・難易度・時間は「条件を選ぶ」から変更できます。
      </p>

      {voiceDefault && (
        <div className="consent">
          <p>
            描画指示の音声を、サーバ経由で音声認識サービス（AmiVoice）へ送信します。
            アプリは音声や文字起こしを保存しません。
          </p>
          <label>
            <input
              type="checkbox"
              checked={consented}
              onChange={(e) => setConsented(e.target.checked)}
            />
            音声が外部サービスへ送信されることに同意します
          </label>
        </div>
      )}
      {loading && (
        <p className="hint" role="status">
          音声認識の利用可否を確認中…
        </p>
      )}

      <div className="actions">
        <button type="button" onClick={onBack}>
          戻る
        </button>
        <button
          type="button"
          className="primary"
          onClick={continueAndRemember}
          disabled={!canContinue}
          autoFocus
        >
          すぐ遊ぶ
        </button>
      </div>
    </section>
  );
}
