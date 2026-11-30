import { useState } from 'react';
import { defaultDeps } from '../features/game/deps';
import { useGame } from '../features/game/useGame';
import { useSpeechProvider } from '../features/speech/useSpeechProvider';
import { ErrorScreen } from './screens/ErrorScreen';
import { hasSeenHowTo, HowToScreen } from './screens/HowToScreen';
import { HomeScreen } from './screens/HomeScreen';
import { PlayScreen } from './screens/PlayScreen';
import { ReadyScreen } from './screens/ReadyScreen';
import { ResultScreen } from './screens/ResultScreen';
import { SettingsScreen } from './screens/SettingsScreen';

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
  const playFromHome = () => {
    // 初回はチュートリアル経由（AC-UI-003-01）。以降はスキップ可。
    if (!howtoSeen) {
      setIdleView('howto');
      return;
    }
    openConfig();
  };
  const continueFromHowTo = () => {
    setHowtoSeen(true);
    openConfig();
  };

  return (
    <main>
      <header className="app-header">
        <h1>Blind Canvas</h1>
        <p className="tagline">Don&apos;t draw. Just talk.</p>
      </header>
      {state.phase === 'IDLE' && idleView === 'home' && (
        <HomeScreen onPlay={playFromHome} onHowTo={openHowTo} showFirstVisitHint={!howtoSeen} />
      )}
      {state.phase === 'IDLE' && idleView === 'howto' && (
        <HowToScreen onContinue={continueFromHowTo} onBack={() => setIdleView('home')} />
      )}
      {state.phase === 'CONFIG' && (
        <SettingsScreen speechProvider={speechProvider} onStart={game.begin} onBack={game.abort} />
      )}
      {(state.phase === 'PREPARING' || state.phase === 'READY') && (
        <ReadyScreen state={state} onStart={game.start} onCancel={game.abort} />
      )}
      {(state.phase === 'STARTING' || state.phase === 'PLAYING' || state.phase === 'FINALIZING') && (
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
