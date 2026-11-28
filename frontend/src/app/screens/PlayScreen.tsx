import { useState, type FormEvent } from 'react';
import { ShapeCanvas } from '../../components/ShapeCanvas';
import type { GameState } from '../../features/game/types';
import { useNow } from '../useNow';

type Props = {
  state: GameState;
  onSubmitText: (text: string) => boolean;
  onConfirmClear: (answer: boolean) => void;
  onFinish: () => void;
  onAbort: () => void;
};

/**
 * S05 Play（Classic）: 正解は表示、作品は非表示（AC-GM-001-01）。
 * 作品の図形・座標・サムネイルは表示せず、文字の通知だけを出す（AC-UI-002-01）。
 */
export function PlayScreen({ state, onSubmitText, onConfirmClear, onFinish, onAbort }: Props) {
  const [text, setText] = useState('');
  const playing = state.phase === 'PLAYING';
  const now = useNow(playing);
  const remaining =
    state.deadline === null ? null : Math.max(0, Math.ceil((state.deadline - now) / 1000));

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
          {state.stage && <ShapeCanvas shapes={state.stage.shapes} label="お題の絵" />}
        </figure>
        <figure>
          <figcaption>あなたの作品</figcaption>
          <div className="hidden-canvas">最後まで見えません</div>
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

      {state.transcripts.length > 0 && (
        <ol className="transcripts" aria-label="発話ログ">
          {state.transcripts.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ol>
      )}
    </section>
  );
}
