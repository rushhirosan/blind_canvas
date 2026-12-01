import { useState, type FormEvent } from 'react';
import { ShapeCanvas } from '../../components/ShapeCanvas';
import { playVisibility } from '../../features/game/config';
import type { GameState, TranscriptEntry } from '../../features/game/types';
import { useNow } from '../useNow';

type Props = {
  state: GameState;
  onSubmitText: (text: string) => boolean;
  onConfirmClear: (answer: boolean) => void;
  onFinish: () => void;
  onAbort: () => void;
};

const STATUS_LABEL: Record<TranscriptEntry['status'], string> = {
  applied: '反映',
  rejected: '拒否',
  finish: '終了',
  confirm: '確認',
  info: '情報',
};

/**
 * S05 Play。モードごとの表示制御（REQ-GM-001 / AC-GM-001-01 / AC-GM-001-02）。
 * Blind 中は作品の図形・座標・サムネイルを出さず、文字の通知だけを出す（AC-UI-002-01）。
 */
export function PlayScreen({ state, onSubmitText, onConfirmClear, onFinish, onAbort }: Props) {
  const [text, setText] = useState('');
  const playing = state.phase === 'PLAYING';
  const now = useNow(playing);
  const remaining =
    state.deadline === null ? null : Math.max(0, Math.ceil((state.deadline - now) / 1000));
  const mode = state.config?.mode ?? 'classic';
  const { showTarget, showArtwork } = playVisibility(mode);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (value === '') return;
    if (onSubmitText(value)) setText('');
  };

  return (
    <section aria-labelledby="play-title">
      <h2 id="play-title">描画中</h2>
      <div className="play-header">
        <p className="timer" role="timer" aria-label="残り時間">
          {state.phase === 'STARTING' ? '開始中…' : remaining === null ? '' : `残り ${remaining} 秒`}
        </p>
        <button type="button" onClick={onFinish} disabled={!playing}>
          完成して終了
        </button>
        <button type="button" onClick={onAbort}>
          中断
        </button>
      </div>

      <div className="play-grid">
        <figure>
          <figcaption>お題</figcaption>
          {showTarget && state.stage ? (
            <ShapeCanvas shapes={state.stage.shapes} label="お題の絵" />
          ) : (
            <div className="hidden-canvas">記憶を頼りに描画中</div>
          )}
        </figure>
        <figure>
          <figcaption>あなたの作品</figcaption>
          {showArtwork ? (
            <ShapeCanvas shapes={state.artwork.shapes} label="あなたの作品" />
          ) : (
            <div className="hidden-canvas">最後まで見えません</div>
          )}
        </figure>
      </div>

      <p className="status" aria-live="polite">
        {state.phase === 'FINALIZING'
          ? '最終認識を待っています…'
          : state.partialText
            ? `認識中: ${state.partialText}`
            : ''}
      </p>
      <p
        className={`notice notice-${state.notice?.kind ?? 'info'}`}
        role={state.notice?.kind === 'error' ? 'alert' : 'status'}
      >
        {state.notice?.text ?? ''}
      </p>

      {state.pendingClear && playing && (
        <div className="confirm" role="alertdialog" aria-label="全消去の確認">
          <p>作品を全部消しますか？（5秒で自動キャンセル）</p>
          <button type="button" onClick={() => onConfirmClear(true)}>
            はい
          </button>
          <button type="button" className="primary" onClick={() => onConfirmClear(false)}>
            いいえ
          </button>
        </div>
      )}

      {state.inputMode === 'voice' && (
        <p className="voice-note">
          {playing ? '🎤 マイクに向かって話してください（例: 中央に赤い丸を描いて）' : ''}
        </p>
      )}

      {state.inputMode === 'text' && (
        <form className="text-input" onSubmit={submit}>
          <label htmlFor="utterance">発話（テキスト入力）</label>
          <input
            id="utterance"
            value={text}
            onChange={(e) => setText(e.target.value)}
            disabled={!playing}
            placeholder="例: 中央に赤い丸を描いて"
            autoComplete="off"
            autoFocus
          />
          <button type="submit" disabled={!playing || text.trim() === ''}>
            送信
          </button>
        </form>
      )}

      <aside className="command-coach" aria-label="言い方のコツ">
        <h3>言い方のコツ</h3>
        <ul>
          <li>1回で「位置＋色＋図形」を言い切る（例: 真ん中に黄色い丸／左に黒い縦の線）</li>
          <li>大きさ: とても小さい／小さい／大きい／とても大きい。省略すると普通</li>
          <li>形: 「横長の四角」「縦の線」。長方形は横長。あとから「最後の図形を小さくして」も可</li>
          <li>相対は「その上に〜」や「水色の四角の左隣に〜」（「最後の図形の上に」は不可）。「戻して」でやり直し</li>
        </ul>
      </aside>

      {state.transcripts.length > 0 && (
        <ol className="transcripts" aria-label="発話ログ">
          {state.transcripts.map((entry, i) => (
            <li key={i} className={`transcript transcript-${entry.status}`}>
              <span className="transcript-status">{STATUS_LABEL[entry.status]}</span>
              <span className="transcript-text">「{entry.text}」</span>
              <span className="transcript-detail">{entry.detail}</span>
              {entry.tip && <span className="transcript-tip">ヒント: {entry.tip}</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
