import type { AdminEditor } from "../hooks/useAdminEditor";
import { statusLabel } from "./statusLabel";
import { FormEvent, useEffect, useMemo, useState } from "react";
import type { FireDanceClub } from "../types";
import { counties, taiwanRegions } from "../data/taiwanRegions";
import {
  archiveClub,
  createClub,
  getManagedClubs,
  updateClub,
  type ClubInput,
  type ClubStatus,
} from "../services/clubs";

const emptyClubForm: ClubInput = {
  schoolName: "",
  clubName: "",
  county: "臺北市",
  summary: "",
  instagramUrl: "",
  youtubeUrl: "",
  status: "draft",
};

function toClubFormState(club: FireDanceClub): ClubInput {
  return {
    schoolName: club.schoolName,
    clubName: club.clubName,
    county: club.county,
    summary: club.summary,
    instagramUrl: club.instagramUrl ?? "",
    youtubeUrl: club.youtubeUrl ?? "",
    status: club.status ?? "draft",
  };
}

export function AdminClubs({ editor }: { editor: AdminEditor }) {
  const [clubs, setClubs] = useState<FireDanceClub[]>([]);
  const [selectedClubId, setSelectedClubId] = useState<string | null>(null);
  const [formState, setFormState] = useState<ClubInput>(emptyClubForm);
  const { isSaving, setIsSaving } = editor;
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  const selectedClub = useMemo(
    () => clubs.find((club) => club.id === selectedClubId) ?? null,
    [clubs, selectedClubId],
  );
  // 新增模式下停用既有項目按鈕，避免尚未儲存的表單內容被覆蓋。
  const clubsByRegion = useMemo(
    () =>
      taiwanRegions
        .map((region) => ({
          ...region,
          clubs: clubs.filter((club) => region.counties.includes(club.county)),
        }))
        .filter((region) => region.clubs.length > 0),
    [clubs],
  );

  useEffect(() => {
    loadClubs();
  }, []);

  async function loadClubs() {
    setErrorMessage("");

    try {
      const nextClubs = await getManagedClubs();
      setClubs(nextClubs);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "社團資料讀取失敗。",
      );
    }
  }

  function handleSelectClub(club: FireDanceClub) {
    if (!editor.begin()) return;
    setSelectedClubId(club.id);
    setFormState(toClubFormState(club));
    setMessage("");
    setErrorMessage("");
  }

  function handleNewClub() {
    if (!editor.begin()) return;
    setSelectedClubId(null);
    setFormState(emptyClubForm);
    setMessage("");
    setErrorMessage("");
  }

  function closeClub() {
    editor.close();
    setSelectedClubId(null);
  }

  async function handleSaveClub(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      // 是否有已選社團 ID，決定這次提交是編輯既有社團或新增社團。
      if (selectedClubId) {
        await updateClub(selectedClubId, formState);
        setMessage("社團資料已更新。");
      } else {
        await createClub(formState);
        setMessage("社團資料已新增。");
      }

      await loadClubs();
      closeClub();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "社團資料儲存失敗。");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleArchiveClub() {
    if (!selectedClubId || !window.confirm("確定封存這筆資料？封存後將停止公開顯示。")) {
      return;
    }

    setIsSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      await archiveClub(selectedClubId);
      await loadClubs();
      closeClub();
      setMessage("社團資料已封存。");
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "社團資料封存失敗。");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <>
      <section className="admin-card">
        <div className="admin-card__title">
          <h2>社團列表</h2>
          <button type="button" onClick={handleNewClub} disabled={isSaving}>
            新增社團
          </button>
        </div>
        <div className="admin-list">
          {clubsByRegion.map((region) => (
            <div className="admin-list-region" key={region.label}>
              <h3>{region.label}</h3>
              {region.clubs.map((club) => (
                <button
                  className={
                    selectedClub?.id === club.id
                      ? "admin-list-item is-active"
                      : "admin-list-item"
                  }
                  type="button"
                  key={club.id}
                  onClick={() => handleSelectClub(club)}
                  disabled={isSaving}
                >
                  <span>{club.clubName}</span>
                  <small>
                    {club.county} / {statusLabel(club.status)}
                  </small>
                </button>
              ))}
            </div>
          ))}
        </div>
      </section>

      {!editor.open ? (
        <div className="admin-idle" role="status">
          {message && <p className="admin-success">{message}</p>}
          {errorMessage && <p className="admin-error">{errorMessage}</p>}
          {!message && !errorMessage && "選擇一筆資料進行編輯，或點選新增。"}
        </div>
      ) : (
      <section className="admin-card admin-editor" ref={editor.panel} tabIndex={-1} aria-label="編輯表單">
        <h2>{selectedClub ? "編輯社團" : "新增社團"}</h2>
        <form className="admin-form" inert={isSaving} onChange={editor.markDirty} onSubmit={handleSaveClub}>
          <label>
            社團名稱
            <input
              value={formState.clubName}
              onChange={(event) =>
                setFormState({ ...formState, clubName: event.target.value })
              }
              required
            />
          </label>
          <label>
            學校名稱
            <input
              value={formState.schoolName}
              onChange={(event) =>
                setFormState({ ...formState, schoolName: event.target.value })
              }
              required
            />
          </label>
          <label>
            縣市
            <select
              value={formState.county}
              onChange={(event) =>
                setFormState({ ...formState, county: event.target.value })
              }
              required
            >
              {counties.map((county) => (
                <option value={county} key={county}>
                  {county}
                </option>
              ))}
            </select>
          </label>
          <label>
            簡介
            <textarea
              rows={4}
              value={formState.summary}
              onChange={(event) =>
                setFormState({ ...formState, summary: event.target.value })
              }
            />
          </label>
          <label>
            Instagram URL
            <input
              type="url"
              value={formState.instagramUrl}
              onChange={(event) =>
                setFormState({ ...formState, instagramUrl: event.target.value })
              }
            />
          </label>
          <label>
            YouTube 頻道 URL
            <input
              type="url"
              value={formState.youtubeUrl}
              onChange={(event) =>
                setFormState({ ...formState, youtubeUrl: event.target.value })
              }
            />
          </label>
          <label>
            狀態
            <select
              value={formState.status}
              onChange={(event) =>
                setFormState({
                  ...formState,
                  status: event.target.value as ClubStatus,
                })
              }
            >
              <option value="draft">草稿</option>
              <option value="published">發布</option>
              <option value="archived">封存</option>
            </select>
          </label>

          {errorMessage && <p role="alert" className="admin-error">{errorMessage}</p>}
          <div className="admin-actions">
            <button type="submit" disabled={isSaving}>
              {isSaving ? "儲存中" : "儲存"}
            </button>
            {selectedClubId ? (
              <button
                className="admin-secondary-button"
                type="button"
                onClick={handleArchiveClub}
                disabled={isSaving}
              >
                封存
              </button>
            ) : null}
              <button
                className="admin-secondary-button"
                type="button"
                onClick={() => { if (editor.canLeave()) { closeClub(); setErrorMessage(""); } }}
                disabled={isSaving}
              >
                {selectedClubId ? "取消編輯" : "取消新增"}
            </button>
          </div>
        </form>
      </section>
      )}
    </>
  );
}
