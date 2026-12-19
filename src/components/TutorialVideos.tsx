import { useEffect, useState } from "react";
import { isSupabaseConfigured } from "../lib/supabase";
import { getPublishedTutorials } from "../services/learningContents";
import { tutorialPlaylists } from "../data/tutorialPlaylists";

function getPlaylistEmbedUrl(playlistId: string): string {
  const params = new URLSearchParams({
    list: playlistId,
    rel: "0",
    modestbranding: "1",
  });

  return `https://www.youtube.com/embed/videoseries?${params.toString()}`;
}

export function TutorialVideos() {
  const [playlists, setPlaylists] = useState<typeof tutorialPlaylists | null>(
    isSupabaseConfigured ? null : tutorialPlaylists,
  );
  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let active = true;
    getPublishedTutorials().then(
      rows => { if (active) setPlaylists(rows); },
      () => { if (active) setPlaylists(tutorialPlaylists); },
    );
    return () => { active = false; };
  }, []);

  return (
    <section className="tutorial-section" aria-labelledby="tutorial-title">
      <div className="tutorial-intro">
        <p className="eyebrow">Flow Tutorials</p>
        <h2 id="tutorial-title">教學影片</h2>
        <p>
          依道具分類整理 YouTube 教學播放清單。播放清單更新後，這裡會自動顯示最新影片。
        </p>
      </div>

      <div className="tutorial-grid">
        {!playlists && <p role="status">教學載入中…</p>}
        {playlists?.length === 0 && <p>目前沒有已發布的教學。</p>}
        {playlists?.map((playlist) => (
          <article
            className={`tutorial-card tutorial-card--${playlist.accent}`}
            key={playlist.playlistId + playlist.id}
          >
            <div className="tutorial-card__copy">
              <p className="eyebrow">Playlist</p>
              <h3>{playlist.title}</h3>
              <p>{playlist.description}</p>
              <a
                href={`https://www.youtube.com/playlist?list=${playlist.playlistId}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                開啟播放清單
              </a>
            </div>

            {/* 使用 YouTube playlist embed，避免逐支維護影片 ID。 */}
            <div className="tutorial-video">
              <iframe
                src={getPlaylistEmbedUrl(playlist.playlistId)}
                title={`${playlist.title} YouTube 播放清單`}
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

