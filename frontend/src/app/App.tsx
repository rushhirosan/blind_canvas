import { useEffect, useState } from 'react';
import { modeNeedsObserve } from '../features/game/config';
import { defaultDeps } from '../features/game/deps';
import { useGame } from '../features/game/useGame';
import { useSpeechProvider } from '../features/speech/useSpeechProvider';
import { PRODUCT_NAME } from '../brand';
import { BrandMark } from '../components/Icons';
import { ErrorScreen } from './screens/ErrorScreen';
import { hasSeenHowTo, HowToScreen } from './screens/HowToScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ObserveScreen } from './screens/ObserveScreen';
import { PlayScreen } from './screens/PlayScreen';
import { ReadyScreen } from './screens/ReadyScreen';
import { ResultScreen } from './screens/ResultScreen';
import { resolveQuickStart, SettingsScreen } from './screens/SettingsScreen';

type IdleView = 'home' | 'howto';

export function App() {
  const game = useGame(defaultDeps);
  const speechProvider = useSpeechProvider();
  const { state } = game;
  const [idleView, setIdleView] = useState<IdleView>('home');
  const [howtoSeen, setHowtoSeen] = useState(() => hasSeenHowTo());

  const openHowTo = () => setIdleView('howto');
  const openConfig = () => {
    setIdleView('home');
    game.openConfig();
  };

  const startQuickPlay = () => {
    const picked = resolveQuickStart(speechProvider);
    if (!picked) return;
    setIdleView('home');
    game.begin(picked.config, picked.stage, picked.inputMode);
  };

  const playFromHome = () => {
    // 初回はチュートリアル経由（AC-UI-003-01）。以降はスキップ可。
    if (!howtoSeen) {
      setIdleView('howto');
      return;
    }
    startQuickPlay();
  };

  const continueFromHowTo = () => {
    setHowtoSeen(true);
    startQuickPlay();
  };

  // Ready完了: Classic/Practiceは自動開始、Memory系は観察へ（開始前は送信しない）。
  useEffect(() => {
    if (state.phase !== 'READY' || !state.config) return;
    if (modeNeedsObserve(state.config.mode)) {
      game.beginObserve();
    } else {
      game.start();
    }
  }, [state.phase, state.config, game.beginObserve, game.start]);

  // Classic/Practiceは自動開始なので Ready 画面を挟まず Play 上で準備表示する（一瞬の準備画面チラつき防止）。
  const preparingForObserve =
    (state.phase === 'PREPARING' || state.phase === 'READY') &&
    !!state.config &&
    modeNeedsObserve(state.config.mode);
  const playPhases =
    state.phase === 'PREPARING' ||
    state.phase === 'READY' ||
    state.phase === 'STARTING' ||
    state.phase === 'PLAYING' ||
    state.phase === 'FINALIZING';
  const showPlay = playPhases && !preparingForObserve;

  return (
    <main>
      <header className="app-header">
        <h1 className="brand-title">
          <BrandMark className="brand-mark" />
          {PRODUCT_NAME}
        </h1>
        <p className="tagline">Don&apos;t draw. Just talk.</p>
      </header>
      {state.phase === 'IDLE' && idleView === 'home' && (
        <HomeScreen
          speechProvider={speechProvider}
          onQuickPlay={playFromHome}
          onSettings={openConfig}
          onHowTo={openHowTo}
          showFirstVisitHint={!howtoSeen}
        />
      )}
      {state.phase === 'IDLE' && idleView === 'howto' && (
        <HowToScreen
          speechProvider={speechProvider}
          onContinue={continueFromHowTo}
          onBack={() => setIdleView('home')}
        />
      )}
      {state.phase === 'CONFIG' && (
        <SettingsScreen speechProvider={speechProvider} onStart={game.begin} onBack={game.abort} />
      )}
      {preparingForObserve && <ReadyScreen state={state} onCancel={game.abort} />}
      {state.phase === 'OBSERVING' && <ObserveScreen state={state} onCancel={game.abort} />}
      {showPlay && (
        <PlayScreen
          state={state}
          onSubmitText={game.submitText}
          onConfirmClear={game.confirmClear}
          onFinish={game.requestFinish}
          onAbort={game.abort}
        />
      )}
      {state.phase === 'RESULT' && (
        <ResultScreen state={state} onRetry={game.openConfig} onHome={game.abort} />
      )}
      {state.phase === 'ERROR' && (
        <ErrorScreen
          state={state}
          onRetry={() => {
            if (state.config && state.stage) game.begin(state.config, state.stage, state.inputMode);
          }}
          onBack={game.openConfig}
        />
      )}
    </main>
  );
}
