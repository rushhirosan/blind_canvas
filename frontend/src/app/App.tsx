import { defaultDeps } from '../features/game/deps';
import { useGame } from '../features/game/useGame';
import { useSpeechProvider } from '../features/speech/useSpeechProvider';
import { ErrorScreen } from './screens/ErrorScreen';
import { HomeScreen } from './screens/HomeScreen';
import { PlayScreen } from './screens/PlayScreen';
import { ReadyScreen } from './screens/ReadyScreen';
import { ResultScreen } from './screens/ResultScreen';
import { SettingsScreen } from './screens/SettingsScreen';

export function App() {
  const game = useGame(defaultDeps);
  const speechProvider = useSpeechProvider();
  const { state } = game;

  return (
    <main>
      <header className="app-header">
        <h1>Blind Canvas</h1>
        <p className="tagline">Don&apos;t draw. Just talk.</p>
      </header>
      {state.phase === 'IDLE' && <HomeScreen onPlay={game.openConfig} />}
      {state.phase === 'CONFIG' && <SettingsScreen speechProvider={speechProvider} onStart={game.begin} onBack={game.abort} />}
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
        <ErrorScreen state={state} onBack={game.openConfig} />
      )}
    </main>
  );
}
