type Props = {
  onPlay: () => void;
  onHowTo: () => void;
  /** 初回は遊び方未確認の案内を出す */
  showFirstVisitHint?: boolean;
};

/** S01 Home */
export function HomeScreen({ onPlay, onHowTo, showFirstVisitHint = false }: Props) {
  return (
    <section aria-labelledby="home-title">
      <h2 id="home-title">声だけで絵を再現しよう</h2>
      <p>
        お題の絵を見ながら、図形・色・位置・大きさを声で指示します。作った絵は最後まで見えません。
        結果発表で、正解とのギャップを楽しんでください。
      </p>
      {showFirstVisitHint && (
        <p className="hint" role="status">
          初めての方は、先に「遊び方」でルールと発話例を確認できます。
        </p>
      )}
      <div className="actions">
        <button type="button" onClick={onHowTo}>
          遊び方
        </button>
        <button type="button" className="primary" onClick={onPlay} autoFocus>
          Play
        </button>
      </div>
    </section>
  );
}
