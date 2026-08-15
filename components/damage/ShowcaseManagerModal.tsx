"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/components/LanguageProvider";
import {
  type SavedShowcase,
  MAX_SAVED_SHOWCASES,
  getSavedShowcases,
  saveShowcase,
  deleteShowcase,
  renameShowcase,
  exportShowcaseToJSON,
  importShowcaseFromJSON,
} from "@/lib/showcase-storage";
import { SparklesIcon, CheckIcon, XIcon } from "@/components/damage/ui";

interface ShowcaseManagerModalProps {
  open: boolean;
  onClose: () => void;
  currentConfig: Omit<SavedShowcase, "id" | "createdAt" | "updatedAt" | "schemaVersion">;
  onLoadShowcase: (showcase: SavedShowcase) => void;
}

export function ShowcaseManagerModal({
  open,
  onClose,
  currentConfig,
  onLoadShowcase,
}: ShowcaseManagerModalProps) {
  const { t } = useLanguage();
  const [showcases, setShowcases] = useState<SavedShowcase[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshShowcases = () => {
    setShowcases(getSavedShowcases());
  };

  useEffect(() => {
    if (open) {
      refreshShowcases();
      setNewTitle(currentConfig.dps.charName ? `${currentConfig.dps.charName} Showcase` : "My Showcase");
      setErrorMsg(null);
      setSuccessMsg(null);
    }
  }, [open, currentConfig]);

  if (!open || typeof document === "undefined") return null;

  const isFull = showcases.length >= MAX_SAVED_SHOWCASES;

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const res = saveShowcase({ ...currentConfig, title: newTitle.trim() });
    if (res.success) {
      refreshShowcases();
      setSuccessMsg("Showcase saved successfully!");
      setTimeout(() => setSuccessMsg(null), 3000);
    } else {
      setErrorMsg(res.error || "Failed to save");
    }
  };

  const handleOverwrite = (targetId: string) => {
    const target = showcases.find((s) => s.id === targetId);
    const title = target?.title || newTitle || "Showcase";
    const res = saveShowcase({ ...currentConfig, title }, targetId);
    if (res.success) {
      refreshShowcases();
      setSuccessMsg(`Showcase "${title}" overwritten with current build!`);
      setTimeout(() => setSuccessMsg(null), 3000);
    } else {
      setErrorMsg(res.error || "Failed to overwrite");
    }
  };

  const handleDelete = (id: string) => {
    if (confirm(t("showcase.confirmDelete"))) {
      deleteShowcase(id);
      refreshShowcases();
    }
  };

  const handleStartRename = (sc: SavedShowcase) => {
    setEditingId(sc.id);
    setEditTitle(sc.title);
  };

  const handleSaveRename = (id: string) => {
    if (editTitle.trim()) {
      renameShowcase(id, editTitle.trim());
      setEditingId(null);
      refreshShowcases();
    }
  };

  const handleExport = (sc: SavedShowcase) => {
    const json = exportShowcaseToJSON(sc);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${sc.title.toLowerCase().replace(/[^a-z0-9]+/g, "_")}_v1.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCurrent = () => {
    const temp: SavedShowcase = {
      ...currentConfig,
      id: "export_current",
      schemaVersion: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      title: newTitle || "Current Showcase",
    };
    handleExport(temp);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = importShowcaseFromJSON(content);
      if (res.success && res.showcase) {
        onLoadShowcase(res.showcase);
        onClose();
      } else {
        setErrorMsg(res.error || t("showcase.importInvalid"));
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-3 sm:p-6"
      style={{
        backgroundColor: "rgba(10, 12, 16, 0.88)",
        backdropFilter: "blur(6px)",
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-2xl bg-[#14171f] border border-genshin-gold/40 rounded-xl shadow-2xl p-4 sm:p-6 md:p-7 flex flex-col max-h-[90dvh] overflow-hidden"
        style={{
          boxShadow: "0 0 35px rgba(0, 0, 0, 0.9), 0 0 15px rgba(244, 205, 104, 0.15)",
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 pb-4 border-b border-theme-border shrink-0">
          <div>
            <h2 className="text-base sm:text-xl font-bold tracking-wide text-genshin-gold flex items-center gap-2">
              <SparklesIcon className="w-5 h-5 text-genshin-gold" />
              <span>{t("showcase.saveTitle")}</span>
            </h2>
            <p className="text-xs text-theme-text-muted mt-0.5">
              Saved builds reproduce 100% of character, weapon, support, and reaction state.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close")}
            className="w-8 h-8 flex items-center justify-center text-sm font-bold text-theme-text-muted hover:text-theme-text border border-theme-border hover:border-theme-border-hover rounded transition cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Notifications */}
        {errorMsg && (
          <div className="mt-3 p-3 bg-red-950/60 border border-red-500/50 rounded text-xs text-red-300 flex items-center gap-2">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-red-400 shrink-0">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="12" />
              <line x1="12" y1="16" x2="12.01" y2="16" />
            </svg>
            <span>{errorMsg}</span>
          </div>
        )}
        {successMsg && (
          <div className="mt-3 p-3 bg-emerald-950/60 border border-emerald-500/50 rounded text-xs text-emerald-300 flex items-center gap-2">
            <CheckIcon className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto py-4 space-y-5">
          {/* Section A: Save Current Showcase */}
          <div className="p-4 bg-theme-bg/60 border border-theme-border rounded-lg space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-theme-text flex items-center justify-between">
              <span>Save Current Build</span>
              <span className="text-[10px] font-medium px-2 py-0.5 rounded border border-genshin-gold/40 text-genshin-gold bg-genshin-gold/10">
                {showcases.length} / {MAX_SAVED_SHOWCASES} Showcases Used
              </span>
            </span>

            <form onSubmit={handleSaveNew} className="flex flex-col sm:flex-row items-center gap-2">
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={t("showcase.enterName")}
                className="flex-1 w-full px-3 py-2 text-xs bg-theme-bg-secondary border border-theme-border focus:border-genshin-gold outline-none rounded text-theme-text placeholder:text-theme-text-muted"
                disabled={isFull}
              />
              <button
                type="submit"
                disabled={isFull || !newTitle.trim()}
                className="w-full sm:w-auto px-4 py-2 text-xs font-bold uppercase tracking-wider bg-genshin-accent text-theme-bg rounded hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer shrink-0"
              >
                + {t("showcase.saveBtn")}
              </button>
            </form>

            {isFull && (
              <p className="text-[11px] text-genshin-gold/90 font-medium">
                {t("showcase.limitDesc")}
              </p>
            )}
          </div>

          {/* Section B: My Saved Showcases */}
          <div className="space-y-3">
            <span className="text-xs font-bold uppercase tracking-wider text-theme-text-secondary block">
              {t("showcase.myShowcases")} ({showcases.length}/{MAX_SAVED_SHOWCASES})
            </span>

            {showcases.length === 0 ? (
              <div className="p-6 text-center border border-dashed border-theme-border rounded-lg text-xs text-theme-text-muted">
                {t("showcase.empty")}
              </div>
            ) : (
              <div className="space-y-2.5">
                {showcases.map((sc, index) => (
                  <div
                    key={sc.id}
                    className="p-3.5 bg-theme-bg/80 border border-theme-border hover:border-theme-border-hover rounded-lg transition flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      {editingId === sc.id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            className="px-2 py-1 text-xs bg-theme-bg-secondary border border-genshin-gold rounded text-theme-text outline-none"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRename(sc.id)}
                            className="text-xs text-emerald-400 font-bold px-2 py-1 cursor-pointer"
                            aria-label="Confirm rename"
                          >
                            <CheckIcon className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="text-xs text-theme-text-muted px-1 cursor-pointer"
                            aria-label="Cancel rename"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-genshin-gold">
                            #{index + 1}
                          </span>
                          <span className="font-bold text-sm text-theme-text truncate">
                            {sc.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStartRename(sc)}
                            className="p-1 text-theme-text-muted hover:text-theme-text cursor-pointer rounded transition"
                            title={t("common.rename")}
                            aria-label={t("common.rename")}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                              <path d="M12 20h9" />
                              <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                            </svg>
                          </button>
                        </div>
                      )}

                      <div className="flex items-center gap-2 flex-wrap mt-1 text-[10px] text-theme-text-muted">
                        <span className="text-theme-text-secondary font-medium">
                          DPS: {sc.dps?.charName || "None"} (Lv.{sc.dps?.charLv})
                        </span>
                        <span>·</span>
                        <span>
                          Team: {(() => {
                            const activeSups = sc.supports?.slice(0, 3).filter((s) => s.charName) || [];
                            const optionalSups = sc.supports?.slice(3).filter((s) => s.charName) || [];
                            if (activeSups.length === 0 && optionalSups.length === 0) return "Solo";
                            const activeText = activeSups.length > 0 ? activeSups.map((s) => s.charName).join(", ") : "Solo";
                            if (optionalSups.length === 0) return activeText;
                            return `${activeText} + ${optionalSups.length} Optional (${optionalSups.map((s) => s.charName).join(", ")})`;
                          })()}
                        </span>
                        {sc.transferredBuffs && sc.transferredBuffs.length > 0 && (
                          <>
                            <span>·</span>
                            <span className="text-genshin-gold/90 font-medium">
                              {sc.transferredBuffs.length} Transferred Buff{sc.transferredBuffs.length > 1 ? "s" : ""}
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0 mt-2 sm:mt-0">
                      <button
                        type="button"
                        onClick={() => {
                          onLoadShowcase(sc);
                          onClose();
                        }}
                        className="px-2.5 py-1 text-xs font-bold uppercase tracking-wider bg-genshin-accent text-theme-bg rounded hover:opacity-90 transition cursor-pointer"
                      >
                        {t("showcase.loadBtn")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleOverwrite(sc.id)}
                        className="px-2 py-1 text-[11px] font-medium text-amber-300 border border-amber-500/40 hover:bg-amber-500/20 rounded transition cursor-pointer"
                        title="Overwrite this slot with current setup"
                      >
                        {t("showcase.overwriteBtn")}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExport(sc)}
                        className="px-2 py-1 text-[11px] font-medium text-theme-text-muted hover:text-theme-text border border-theme-border rounded transition cursor-pointer"
                        title="Export this showcase to JSON"
                      >
                        Export JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(sc.id)}
                        className="w-7 h-7 flex items-center justify-center text-xs text-theme-text-muted hover:text-red-400 border border-theme-border hover:border-red-400/50 rounded transition cursor-pointer"
                        title={t("common.delete")}
                        aria-label={t("common.delete")}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section C: Export Current & Import JSON */}
          <div className="pt-3 border-t border-theme-border-light flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImportFile}
                accept=".json,application/json"
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 text-xs font-semibold tracking-wider uppercase border border-theme-border hover:border-theme-border-hover bg-theme-bg/60 text-theme-text rounded transition cursor-pointer"
              >
                {t("showcase.importJSON")}
              </button>
              <button
                type="button"
                onClick={handleExportCurrent}
                className="px-3 py-1.5 text-xs font-semibold tracking-wider uppercase border border-theme-border hover:border-theme-border-hover bg-theme-bg/60 text-theme-text rounded transition cursor-pointer"
              >
                Export Current Build (.JSON)
              </button>
            </div>
            <span className="text-[10px] text-theme-text-muted">
              Schema v{1} Validated
            </span>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
