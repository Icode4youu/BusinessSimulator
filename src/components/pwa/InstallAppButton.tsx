"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(window.navigator.userAgent);
}

function standaloneMedia(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
}

export default function InstallAppButton() {
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(display-mode: standalone)");
    const updateInstalled = () => setInstalled(standaloneMedia());
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setInstallPrompt(null);
      setHelpOpen(false);
    };

    updateInstalled();
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    media.addEventListener("change", updateInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
      media.removeEventListener("change", updateInstalled);
    };
  }, []);

  async function install() {
    if (installPrompt) {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") setInstallPrompt(null);
      return;
    }
    setHelpOpen(true);
  }

  if (installed) {
    return (
      <span className="btn btn-ghost px-5 py-3 text-sm opacity-90" title="The app is installed on this device">
        ✅ App installed
      </span>
    );
  }

  return (
    <>
      <button type="button" className="btn btn-blue px-5 py-3 text-sm" onClick={install}>
        📲 Download app
      </button>
      {helpOpen && (
        <div className="fixed bottom-4 left-1/2 z-50 w-[min(430px,calc(100%-2rem))] -translate-x-1/2 rounded-2xl border border-blue-300/30 bg-navy-950/95 p-4 shadow-2xl backdrop-blur">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-black text-white">Install Supermarket Tycoon</p>
              {isIos() ? (
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  In Safari, tap <span className="font-bold text-blue-200">Share</span>, then choose <span className="font-bold text-blue-200">Add to Home Screen</span>. Open it from your home screen for the app-like landscape experience.
                </p>
              ) : (
                <p className="mt-1 text-xs leading-relaxed text-slate-300">
                  Open your browser menu and choose <span className="font-bold text-blue-200">Install app</span> or <span className="font-bold text-blue-200">Add to Home screen</span>. On supported Android devices, the installed app opens in landscape orientation.
                </p>
              )}
            </div>
            <button type="button" className="rounded-lg bg-white/10 px-2 py-1 text-xs font-bold text-slate-200 hover:bg-white/20" onClick={() => setHelpOpen(false)} aria-label="Close install instructions">
              ✕
            </button>
          </div>
        </div>
      )}
    </>
  );
}
