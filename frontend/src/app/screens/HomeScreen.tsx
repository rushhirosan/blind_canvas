import { useState } from 'react';
import { BookIcon, GearIcon, HomeHeroArt, PlayIcon } from '../../components/Icons';
import type { SpeechProviderStatus } from '../../features/speech/useSpeechProvider';
import { defaultInputMode } from './SettingsScreen';

type Props = {
  speechProvider: SpeechProviderStatus;
  onQuickPlay: () => void;
  onSettings: () => void;
  onHowTo: () => void;
  /** 初回は遊び方未確認の案内を出す */
  showFirstVisitHint?: boolean;
};

/** S01 Home。既定条件ですぐ遊ぶ（詳細は条件を選ぶへ）。 */
export function HomeScreen({
  speechProvider,
  onQuickPlay,
  onSettings,
  onHowTo,
  showFirstVisitHint = false,
}: Props) {
  const [consented, setConsented] = useState(false);
  const voiceDefault = defaultInputMode(speechProvider) === 'voice';
  const loading = speechProvider === 'loading';
  // 初回は遊び方へ進むだけなので同意は HowTo 側。以降のすぐ遊ぶはここで同意。
  const requireConsent = voiceDefault && !showFirstVisitHint;
  const canQuickPlay = !loading && (!requireConsent || consented);

  return (
    <section aria-labelledby="home-title" className="home-screen">
      <HomeHeroArt className="home-hero" />
      <h2 id="home-title" className="home-title">
        声だけで絵を再現しよう
      </h2>
      <p>
        お題の絵を見ながら、図形・色・位置・大きさを声で指示します。作った絵は最後まで見えません。
        結果発表で、正解とのギャップを楽しんでください。
      </p>
      <p className="hint">すぐ遊ぶと Classic・Normal・60秒・おまかせお題で開始します。</p>
      {showFirstVisitHint && (
        <p className="hint" role="status">
          初めての方は、先に遊び方（ルールと発話例）を確認します。
        </p>
      )}

      {requireConsent && (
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
      {!loading && !voiceDefault && (
        <p className="hint">
          この環境ではテキスト入力で遊びます（マイクは使いません）。音声にする場合は「条件を選ぶ」から切り替えられます。
        </p>
      )}

      <div className="actions">
        <button type="button" className="btn-with-icon" onClick={onHowTo}>
          <BookIcon />
          遊び方
        </button>
        <button type="button" className="btn-with-icon" onClick={onSettings}>
          <GearIcon />
          条件を選ぶ
        </button>
        <button
          type="button"
          className="primary btn-with-icon"
          onClick={onQuickPlay}
          disabled={!canQuickPlay}
          autoFocus
        >
          <PlayIcon />
          すぐ遊ぶ
        </button>
      </div>
    </section>
  );
}
