// MusicKitは<script src="https://js-cdn.music.apple.com/musickit/v3/musickit.js"></script>を
// <head>に入れておく前提（_app/layout等で）
// Next App Routerなら app/layout.tsx の <head> に script タグを追加してください。

// BUGFIX: TypeScript上でグローバルの MusicKit 型が存在しないためビルドエラーになることがある。
// ここで簡易宣言してエラーを回避（実体は外部scriptで提供される）。
// eslint-disable-next-line @typescript-eslint/no-explicit-any
declare const MusicKit: any;

let readyPromise: Promise<typeof MusicKit> | null = null;

export function initMusicKit(devToken: string) {
  if (readyPromise) return readyPromise;
  // IMPROVEMENT: Avoid race condition where the <script> finished loading before the
  // event listener is attached. If MusicKit is already on window, configure immediately.
  readyPromise = new Promise((resolve) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const w = window as any;
    if (w.MusicKit) {
      w.MusicKit.configure({ developerToken: devToken, app: { name: "Setlist Swipe", build: "1.0.0" } });
      resolve(w.MusicKit as typeof MusicKit);
      return;
    }
    document.addEventListener("musickitloaded", () => {
      const mk = MusicKit.configure({
        developerToken: devToken,
        app: { name: "Setlist Swipe", build: "1.0.0" },
      });
      resolve(MusicKit);
    });
  });
  return readyPromise;
}

export async function authorize() {
  const mk = await (readyPromise ?? Promise.reject("MusicKit not initialized"));
  return mk.getInstance().authorize(); // => Music User Token
}

// Helper to return MusicKit instance storefront alongside token
export async function authorizeAndGetStorefront() {
  const mk = await (readyPromise ?? Promise.reject("MusicKit not initialized"));
  const token = await mk.getInstance().authorize();
  const storefront = mk.getInstance().storefrontId as string | undefined;
  return { token, storefront };
}
