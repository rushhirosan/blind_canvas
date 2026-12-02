import { useState } from 'react';
import { findStage, stagesByDifficulty } from '../../data/stages';
import type { Difficulty, GameConfig, Mode, Stage } from '../../domain/drawing/types';
import type { InputMode } from '../../features/speech/factory';
import type { SpeechProviderStatus } from '../../features/speech/useSpeechProvider';
import {
  createClassicConfig,
  createGameConfig,
  DIFFICULTY_PRESETS,
  DRAW_SECONDS,
  isCustom,
  MODE_OPTIONS,
  modeNeedsObserve,
  normalizeDrawSeconds,
  normalizeObserveSeconds,
  OBSERVE_SECONDS,
} from '../../features/game/config';

type Props = {
  speechProvider: SpeechProviderStatus;
  onStart: (config: GameConfig, stage: Stage, inputMode: InputMode) => void;
  onBack: () => void;
};

const DIFFICULTIES: Difficulty[] = (['easy', 'normal', 'hard', 'expert'] as const).filter(
  (d) => stagesByDifficulty(d).length > 0,
);
const RANDOM = 'random';

/** 公開版の既定は音声。サーバが非対応のときだけテキスト（ADR-010 / TASK-015）。 */
export function defaultInputMode(speechProvider: SpeechProviderStatus): InputMode {
  return speechProvider === 'amivoice' ? 'voice' : 'text';
}

/** Home/HowToの「すぐ遊ぶ」用。Classic・提供中の既定難易度・おまかせお題。 */
export function resolveQuickStart(speechProvider: SpeechProviderStatus): {
  config: GameConfig;
  stage: Stage;
  inputMode: InputMode;
} | null {
  const difficulty: Difficulty = DIFFICULTIES.includes('normal')
    ? 'normal'
    : (DIFFICULTIES[0] ?? 'normal');
  const candidates = stagesByDifficulty(difficulty);
  if (candidates.length === 0) return null;
  const stage = candidates[Math.floor(Math.random() * candidates.length)]!;
  const drawSeconds = DIFFICULTY_PRESETS[difficulty].drawSeconds;
  return {
    config: createClassicConfig(difficulty, drawSeconds, stage.id),
    stage,
    inputMode: defaultInputMode(speechProvider),
  };
}

/** S02 Settings。4モード選択と観察時間（TASK-010 / REQ-GM-001, REQ-GM-002）。 */
export function SettingsScreen({ speechProvider, onStart, onBack }: Props) {
  const voiceAvailable = speechProvider === 'amivoice';
  // null = 未選択。サーバ結果が分かるまでは既定（ADR-010）に従う。手動切替後は上書きしない。
  const [inputMode, setInputMode] = useState<InputMode | null>(null);
  const [consented, setConsented] = useState(false);
  const input: InputMode = voiceAvailable ? (inputMode ?? 'voice') : 'text';
  const [gameMode, setGameMode] = useState<Mode>('classic');
  // 既定は Normal。該当ステージがない間は提供中の最初の難易度にする。
  const [difficulty, setDifficulty] = useState<Difficulty>(
    DIFFICULTIES.includes('normal') ? 'normal' : (DIFFICULTIES[0] ?? 'normal'),
  );
  const [drawSeconds, setDrawSeconds] = useState<number>(DIFFICULTY_PRESETS[difficulty].drawSeconds);
  const [observeSeconds, setObserveSeconds] = useState<number>(
    DIFFICULTY_PRESETS[difficulty].observeSeconds,
  );
  const [stageChoice, setStageChoice] = useState<string>(RANDOM);

  const candidates = stagesByDifficulty(difficulty);
  const needsObserve = modeNeedsObserve(gameMode);
  const custom = isCustom(difficulty, drawSeconds, {
    mode: gameMode,
    observeSeconds: needsObserve ? observeSeconds : undefined,
  });

  const changeDifficulty = (next: Difficulty) => {
    setDifficulty(next);
    setDrawSeconds(DIFFICULTY_PRESETS[next].drawSeconds);
    setObserveSeconds(DIFFICULTY_PRESETS[next].observeSeconds);
    setStageChoice(RANDOM);
  };

  const changeMode = (next: Mode) => {
    setGameMode(next);
    if (modeNeedsObserve(next)) {
      setObserveSeconds(DIFFICULTY_PRESETS[difficulty].observeSeconds);
    }
  };

  const start = () => {
    const stage =
      stageChoice === RANDOM
        ? candidates[Math.floor(Math.random() * candidates.length)]
        : findStage(stageChoice);
    if (!stage) return;
    onStart(
      createGameConfig(gameMode, difficulty, drawSeconds, stage.id, observeSeconds),
      stage,
      input,
    );
  };

  return (
    <section aria-labelledby="settings-title">
      <h2 id="settings-title">条件を選ぶ</h2>

      <fieldset>
        <legend>ゲームモード</legend>
        {MODE_OPTIONS.map((m) => (
          <label key={m.id} className="choice choice-block">
            <input
              type="radio"
              name="game-mode"
              checked={gameMode === m.id}
              onChange={() => changeMode(m.id)}
            />
            <span>
              <strong>{m.label}</strong> — {m.description}
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset>
        <legend>難易度（お題）</legend>
        {DIFFICULTIES.map((d) => (
          <label key={d} className="choice">
            <input
              type="radio"
              name="difficulty"
              checked={difficulty === d}
              onChange={() => changeDifficulty(d)}
            />
            {DIFFICULTY_PRESETS[d].label}
          </label>
        ))}
      </fieldset>

      <div className="field">
        <label htmlFor="draw-seconds">
          描画時間: <strong>{drawSeconds}秒</strong>
          {custom && <span className="badge">Custom</span>}
        </label>
        <input
          id="draw-seconds"
          type="range"
          min={DRAW_SECONDS.min}
          max={DRAW_SECONDS.max}
          step={DRAW_SECONDS.step}
          value={drawSeconds}
          onChange={(e) => setDrawSeconds(normalizeDrawSeconds(Number(e.target.value)))}
        />
      </div>

      {needsObserve && (
        <div className="field">
          <label htmlFor="observe-seconds">
            観察時間: <strong>{observeSeconds}秒</strong>
            {custom && <span className="badge">Custom</span>}
          </label>
          <input
            id="observe-seconds"
            type="range"
            min={OBSERVE_SECONDS.min}
            max={OBSERVE_SECONDS.max}
            step={OBSERVE_SECONDS.step}
            value={observeSeconds}
            onChange={(e) => setObserveSeconds(normalizeObserveSeconds(Number(e.target.value)))}
          />
        </div>
      )}

      <div className="field">
        <label htmlFor="stage-choice">お題</label>
        <select id="stage-choice" value={stageChoice} onChange={(e) => setStageChoice(e.target.value)}>
          <option value={RANDOM}>おまかせ</option>
          {candidates.map((s, i) => (
            <option key={s.id} value={s.id}>
              お題{i + 1}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend>入力方法</legend>
        <label className="choice">
          <input
            type="radio"
            name="input-mode"
            checked={input === 'voice'}
            disabled={!voiceAvailable}
            onChange={() => setInputMode('voice')}
          />
          音声（マイク）
        </label>
        <label className="choice">
          <input
            type="radio"
            name="input-mode"
            checked={input === 'text'}
            onChange={() => setInputMode('text')}
          />
          テキスト入力（練習・開発用）
        </label>
        {!voiceAvailable && (
          <p className="hint">
            {speechProvider === 'loading'
              ? '音声認識の利用可否を確認中…'
              : 'このサーバでは音声認識が有効ではありません。テキスト入力で遊べます（マイクは使いません）。'}
          </p>
        )}
        {input === 'voice' && (
          <div className="consent">
            <p>
              描画指示の音声を、サーバ経由で音声認識サービス（AmiVoice）へ送信します。
              アプリは音声や文字起こしを保存しません。
            </p>
            <label>
              <input type="checkbox" checked={consented} onChange={(e) => setConsented(e.target.checked)} />
              音声が外部サービスへ送信されることに同意します
            </label>
          </div>
        )}
      </fieldset>

      <div className="actions">
        <button type="button" onClick={onBack}>
          戻る
        </button>
        <button
          type="button"
          className="primary"
          onClick={start}
          disabled={candidates.length === 0 || (input === 'voice' && !consented)}
        >
          この条件で進む
        </button>
      </div>
    </section>
  );
}
