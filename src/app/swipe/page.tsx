"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { initMusicKit, authorizeAndGetStorefront } from "@/lib/musickit/initClient";
import { loadTTL, saveTTL } from "@/lib/storage/ttlIndexedDb";

// NOTE: スワイプ初期カードの /api/me/seed/tracks は未実装。
// MusicKit の /v1/me/... をクライアントから扱う前提のため、まずはカタログ Top Songs のみで MVP を成立させています。
// 認可済みなら将来的に MusicKit.getInstance() を使って /v1/me/recent/... 等から初期カードを生成してください。

type Artist = { id: string; name: string; artwork?: { url: string } };
type Song = { id: string; attributes?: { name?: string; artistName?: string; durationInMillis?: number; previews?: { url: string }[] } };

type SetItem = { id: string; name: string; artistName?: string };

export default function SwipePage() {
  const [linked, setLinked] = useState<boolean | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [term, setTerm] = useState("");
  const [artists, setArtists] = useState<Artist[]>([]);
  const [songs, setSongs] = useState<Song[]>([]);
  const [currentArtistId, setCurrentArtistId] = useState<string | null>(null);

  // Local TTL storage (1 week) for setlist and history
  const [setlist, setSetlist] = useState<SetItem[]>(() => loadTTL<SetItem[]>("setlist") ?? []);
  const [history, setHistory] = useState<string[]>(() => loadTTL<string[]>("history") ?? []);
  useEffect(() => saveTTL("setlist", setlist), [setlist]);
  useEffect(() => saveTTL("history", history), [history]);

  // Lightweight suggestion (3 items) right after an add
  const [suggestions, setSuggestions] = useState<Song[]>([]);

  // Preview player via <audio> using catalog preview url (fallback if not authorized)
  const audioRef = useRef<HTMLAudioElement | null>(null);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const longPressTimer = useRef<any>(null);

  useEffect(() => {
    fetch("/api/auth/apple/status").then(r => r.json()).then(d => setLinked(!!d.linked)).catch(() => setLinked(false));
  }, []);

  const linkButton = useMemo(() => {
    if (linked === null) return "読み込み中…";
    return linked ? "接続済み ✅" : "Apple Musicに接続する";
  }, [linked]);

  async function handleLink() {
    if (linked) return;
    // 1) dev token 取得 → MusicKit 初期化（Dev Tokenはカタログ用途では配布せず、authorize 初期化のみに限定）
    try {
      const { devToken } = await fetch("/api/auth/apple/devtoken").then(r => r.json());
      await initMusicKit(devToken);
      // 2) authorize → user token + storefront をサーバへ送信（サーバは暗号化保存。CookieはHttpOnly）
      const { token, storefront } = await authorizeAndGetStorefront();
      await fetch("/api/auth/apple/link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, storefront }),
      });
      // 3) 状態更新
      const st = await fetch("/api/auth/apple/status").then(r => r.json());
      setLinked(st.linked);
      setLinkError(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/no-unused-vars
    } catch (e: any) {
      // 失効・ポップアップブロック時の簡易ハンドリング：再接続導線を残す
      setLinkError("Apple Musicの接続が必要です。再接続をお試しください。");
      setLinked(false);
    }
  }

  async function search() {
    if (!term.trim()) return;
    const res = await fetch(`/api/catalog/search?term=${encodeURIComponent(term)}&types=artists&limit=5`);
    const data = await res.json();
    setArtists(data.artists ?? []);
    setSongs([]);
    setCurrentArtistId(null);
  }

  async function showTopSongs(artistId: string) {
    const res = await fetch(`/api/catalog/artists/${artistId}/top-songs`);
    const data = await res.json();
    setSongs(data.songs ?? []);
    setCurrentArtistId(artistId);
  }

  // Swipe actions
  const addToSet = useCallback(async (song: Song) => {
    const name = song.attributes?.name ?? "";
    const artistName = song.attributes?.artistName;
    setSetlist((prev) => [...prev, { id: song.id, name, artistName }]);
    setHistory((h) => [...h, song.id]);
    // 軽いサジェスト（3件）：同アーティストのTop Songsから、未選曲のものを3件
    if (currentArtistId) {
      try {
        const res = await fetch(`/api/catalog/artists/${currentArtistId}/top-songs`);
        const data = await res.json();
        const pool: Song[] = data.songs ?? [];
        const used = new Set([song.id, ...history, ...setlist.map((s) => s.id)]);
        const picks = pool.filter((s: Song) => !used.has(s.id)).slice(0, 3);
        setSuggestions(picks);
      } catch {
        setSuggestions([]);
      }
    }
    // Remove from current songs stack (like swipe-right)
    setSongs((prev) => prev.filter((s) => s.id !== song.id));
  }, [currentArtistId, history, setlist]);

  const skip = useCallback((song: Song) => {
    setHistory((h) => [...h, song.id]);
    setSongs((prev) => prev.filter((s) => s.id !== song.id));
  }, []);

  const markTopPick = useCallback((song: Song) => {
    // 最有力（上スワイプ想定）：先頭に挿入
    const name = song.attributes?.name ?? "";
    const artistName = song.attributes?.artistName;
    setSetlist((prev) => [{ id: song.id, name, artistName }, ...prev]);
    setHistory((h) => [...h, song.id]);
    setSongs((prev) => prev.filter((s) => s.id !== song.id));
  }, []);

  // Long-press preview (use catalog preview URL; fallback gracefully)
  const handlePressStart = (song: Song) => {
    clearTimeout(longPressTimer.current);
    longPressTimer.current = setTimeout(() => {
      const url = song.attributes?.previews?.[0]?.url;
      if (!url) return;
      if (!audioRef.current) audioRef.current = new Audio();
      audioRef.current.src = url;
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    }, 400); // 0.4s long press
  };
  const handlePressEnd = () => {
    clearTimeout(longPressTimer.current);
    audioRef.current?.pause();
  };

  // "追い曲提案"（セトリ補完）: 現在のセトリ内のアーティスト名でTop Songsから候補
  const [followUps, setFollowUps] = useState<Song[]>([]);
  async function proposeFollowUps() {
    // 簡易ロジック：最後に追加した曲のアーティストを基にTop Songs 3件
    const last = setlist[0] ?? setlist[setlist.length - 1];
    if (!last || !currentArtistId) {
      setFollowUps([]);
      return;
    }
    try {
      const res = await fetch(`/api/catalog/artists/${currentArtistId}/top-songs`);
      const data = await res.json();
      const pool: Song[] = data.songs ?? [];
      const used = new Set([...history, ...setlist.map((s) => s.id)]);
      setFollowUps(pool.filter((s) => !used.has(s.id)).slice(0, 3));
    } catch {
      setFollowUps([]);
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center gap-3">
        <button onClick={handleLink} className="px-4 py-2 rounded-md border">
          {linkButton}
        </button>
        <div className="text-sm text-gray-500">（接続すると「最近追加/再生」も使えます）</div>
      </div>

      <div className="flex gap-2">
        <input
          className="border rounded px-3 py-2 w-80"
          placeholder="アーティスト名で検索（例: 米津玄師）"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
        <button onClick={search} className="px-4 py-2 rounded-md border">検索</button>
      </div>

      {linkError && (
        <div className="text-sm text-red-600">{linkError}</div>
      )}

      {artists.length > 0 && (
        <div className="space-y-2">
          <h2 className="font-semibold">候補アーティスト</h2>
          <ul className="space-y-1">
            {artists.map((a) => (
              <li key={a.id}>
                <button className="underline" onClick={() => showTopSongs(a.id)}>
                  {a.name}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {songs.length > 0 && (
        <div className="space-y-3">
          <h2 className="font-semibold">スワイプ候補（Top Songs）</h2>
          <div className="grid gap-2">
            {songs.slice(0, 1).map((s) => (
              <div
                key={s.id}
                className="border rounded p-4 select-none"
                onMouseDown={() => handlePressStart(s)}
                onMouseUp={handlePressEnd}
                onMouseLeave={handlePressEnd}
                onTouchStart={() => handlePressStart(s)}
                onTouchEnd={handlePressEnd}
              >
                <div className="font-medium">{s.attributes?.name}</div>
                <div className="text-sm text-gray-500">{s.attributes?.artistName} ・ {Math.round((s.attributes?.durationInMillis ?? 0) / 1000)}s</div>
                <div className="mt-3 flex gap-2">
                  <button className="px-3 py-1 border rounded" onClick={() => skip(s)}>左=スキップ</button>
                  <button className="px-3 py-1 border rounded" onClick={() => addToSet(s)}>右=追加</button>
                  <button className="px-3 py-1 border rounded" onClick={() => markTopPick(s)}>上=最有力</button>
                </div>
                <div className="text-xs text-gray-500 mt-2">ロングプレスで試聴（プレビューがある場合）</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {suggestions.length > 0 && (
        <div className="space-y-2">
          <h3 className="font-medium">追加直後のサジェスト（3件）</h3>
          <ul className="space-y-1">
            {suggestions.map((s) => (
              <li key={s.id} className="flex items-center gap-2">
                <span className="text-sm">{s.attributes?.name} — {s.attributes?.artistName}</span>
                <button className="text-xs px-2 py-1 border rounded" onClick={() => addToSet(s)}>追加</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="font-semibold">セトリ</h2>
        <div className="flex items-center gap-2">
          <button className="px-3 py-1 border rounded" onClick={proposeFollowUps}>追い曲提案（補完）</button>
        </div>
        {setlist.length === 0 ? (
          <div className="text-sm text-gray-500">まだ曲がありません。右スワイプで追加。</div>) : (
          <ol className="list-decimal list-inside space-y-1">
            {setlist.map((s) => (
              <li key={s.id}>{s.name} — {s.artistName}</li>
            ))}
          </ol>
        )}
        {followUps.length > 0 && (
          <div className="space-y-1">
            <div className="text-sm text-gray-600">補完候補</div>
            <ul className="space-y-1">
              {followUps.map((s) => (
                <li key={s.id} className="flex items-center gap-2">
                  <span className="text-sm">{s.attributes?.name} — {s.attributes?.artistName}</span>
                  <button className="text-xs px-2 py-1 border rounded" onClick={() => addToSet(s)}>追加</button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <audio ref={audioRef} hidden />
    </div>
  );
}
