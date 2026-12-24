import { useAdminEditor } from "../hooks/useAdminEditor";
import { FormEvent, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { logoUrl } from "../assets";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import { AdminLearningContents } from "./AdminLearningContents";
import { AdminOnlineActivities } from "./AdminOnlineActivities";
import { AdminClubs } from "./AdminClubs";
import { AdminEvents } from "./AdminEvents";

type AdminSection = "clubs" | "events" | "learning" | "online";

export function AdminApp() {
  const [activeSection, setActiveSection] = useState<AdminSection>("clubs");
  const [session, setSession] = useState<Session | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const editor = useAdminEditor();
  const { isSaving, setIsSaving } = editor;
  const [errorMessage, setErrorMessage] = useState("");

  const adminTitle =
    activeSection === "clubs"
      ? "社團資料後台"
      : activeSection === "events"
        ? "活動資料後台"
        : activeSection === "learning"
          ? "教學與文章後台"
          : "網路活動後台";

  useEffect(() => {
    // 後台依賴 Supabase Auth；公開頁的缺少設定狀態由各自頁面處理。
    if (!supabase) {
      setIsLoading(false);
      setErrorMessage("尚未設定 Supabase 環境變數。");
      return;
    }

    let isMounted = true;

    supabase.auth.getSession().then(({ data }) => {
      if (isMounted) {
        setSession(data.session);
        setIsLoading(false);
      }
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
    });

    return () => {
      isMounted = false;
      data.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) editor.close(false);
  }, [session]);

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!supabase) {
      setErrorMessage("尚未設定 Supabase 環境變數。");
      return;
    }

    setIsSaving(true);
    setErrorMessage("");

    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    setIsSaving(false);

    if (error) {
      setErrorMessage(error.message);
    }
  }

  async function handleLogout() {
    if (!supabase) {
      return;
    }

    if (!editor.canLeave()) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      setErrorMessage(error.message);
      return;
    }
    editor.close(false);
  }

  function handleSelectSection(section: AdminSection) {
    // 切換後台表單時清掉前一個分頁留下的成功或錯誤訊息。
    if (section === activeSection || !editor.canLeave()) return;
    editor.close(false);
    setActiveSection(section);
    setErrorMessage("");
  }


  if (isLoading) {
    return (
      <main className="admin-shell">
        <p>後台載入中。</p>
      </main>
    );
  }

  if (!isSupabaseConfigured) {
    return (
      <main className="admin-shell">
        <section className="admin-card">
          <h1>後台無法啟動</h1>
          <p>請先設定 Supabase 環境變數。</p>
        </section>
      </main>
    );
  }

  if (!session) {
    return (
      <main className="admin-shell">
        <section className="admin-login">
          <div className="site-brand">
            <img src={logoUrl} alt="Fire & Flow Donkey" />
            <div>
              <p>Fire & Flow</p>
              <strong>DONKEY</strong>
            </div>
          </div>
          <p className="eyebrow">Admin</p>
          <h1>管理員登入</h1>
          <form className="admin-form" onSubmit={handleLogin}>
            <label>
              Email
              <input
                autoComplete="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            {errorMessage ? <p className="admin-error">{errorMessage}</p> : null}
            <button type="submit" disabled={isSaving}>
              {isSaving ? "登入中" : "登入"}
            </button>
          </form>
        </section>
      </main>
    );
  }

  return (
    <main className="admin-shell">
      <header className="admin-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>{adminTitle}</h1>
        </div>
        <button className="admin-secondary-button" type="button" disabled={isSaving} onClick={handleLogout}>
          登出
        </button>
      </header>

      <nav className="admin-section-tabs" aria-label="後台管理分類">
        <button
          className={activeSection === "clubs" ? "is-active" : ""}
          type="button"
          disabled={isSaving}
          onClick={() => handleSelectSection("clubs")}
        >
          社團
        </button>
        <button
          className={activeSection === "events" ? "is-active" : ""}
          type="button"
          disabled={isSaving}
          onClick={() => handleSelectSection("events")}
        >
          活動
        </button>
        <button
          className={activeSection === "learning" ? "is-active" : ""}
          type="button"
          disabled={isSaving}
          onClick={() => handleSelectSection("learning")}
        >
          教學與文章
        </button>
        <button
          className={activeSection === "online" ? "is-active" : ""}
          type="button"
          disabled={isSaving}
          onClick={() => handleSelectSection("online")}
        >
          網路活動
        </button>
      </nav>

      <div className="admin-layout" aria-busy={isSaving}>
        {activeSection === "clubs" ? (
          <AdminClubs editor={editor} />
        ) : activeSection === "events" ? (
          <AdminEvents editor={editor} />
        ) : activeSection === "learning" ? (
          <AdminLearningContents editor={editor} />
        ) : (
          <AdminOnlineActivities editor={editor} />
        )}
      </div>
    </main>
  );
}

