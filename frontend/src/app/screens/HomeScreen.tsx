type Props = { onPlay: () => void };

/** S01 Home */
export function HomeScreen({ onPlay }: Props) {
  return (
    <section aria-labelledby="home-title">
      <h2 id="home-title">声だけで絵を再現しよう</h2>
      <p>
        お題の絵を見ながら、図形・色・位置・大きさを声で指示します。作った絵は最後まで見えません。
        結果発表で、正解とのギャップを楽しんでください。
      </p>
      <button type="button" className="primary" onClick={onPlay} autoFocus>
        Play
      </button>
    </section>
  );
}
