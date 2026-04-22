// src/processList.js
// 进程列表 UI（系统监视面板）

import { invoke } from "@tauri-apps/api/core";

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatCpu(cpu) {
  if (typeof cpu !== "number" || !Number.isFinite(cpu)) return "0.0%";
  return `${cpu.toFixed(1)}%`;
}

function formatMemMb(mb) {
  if (typeof mb !== "number" || !Number.isFinite(mb)) return "0 MB";
  if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
  return `${Math.round(mb)} MB`;
}

function nowTimeText() {
  const d = new Date();
  return d.toLocaleTimeString();
}

export const processList = {
  _timer: null,
  _inFlight: false,
  _intervalMs: 3000,
  _limit: 25,

  init(options = {}) {
    this._intervalMs = options.intervalMs ?? 3000;
    this._limit = options.limit ?? 25;

    const bodyEl = document.getElementById("process-list-body");
    const statusEl = document.getElementById("process-list-status");

    if (!bodyEl) {
      console.warn("processList: #process-list-body not found");
      return;
    }

    const tick = async () => {
      if (this._inFlight) return;
      this._inFlight = true;
      try {
        const items = await invoke("get_process_list", { limit: this._limit });
        if (Array.isArray(items)) {
          this.render(items, bodyEl, statusEl);
        } else {
          this.render([], bodyEl, statusEl);
        }
      } catch (e) {
        console.error("processList: invoke get_process_list failed", e);
        bodyEl.innerHTML =
          '<div class="process-empty">获取进程列表失败</div>';
        if (statusEl) statusEl.textContent = `更新失败 ${nowTimeText()}`;
      } finally {
        this._inFlight = false;
      }
    };

    tick();
    this._timer = window.setInterval(tick, this._intervalMs);
  },

  // 更新刷新间隔（运行时）
  updateInterval(intervalMs) {
    if (this._timer) {
      window.clearInterval(this._timer);
    }
    this._intervalMs = intervalMs;
    const bodyEl = document.getElementById("process-list-body");
    const statusEl = document.getElementById("process-list-status");
    
    const tick = async () => {
      if (this._inFlight) return;
      this._inFlight = true;
      try {
        const items = await invoke("get_process_list", { limit: this._limit });
        if (Array.isArray(items)) {
          this.render(items, bodyEl, statusEl);
        } else {
          this.render([], bodyEl, statusEl);
        }
      } catch (e) {
        console.error("processList: invoke get_process_list failed", e);
        bodyEl.innerHTML = '<div class="process-empty">获取进程列表失败</div>';
        if (statusEl) statusEl.textContent = `更新失败 ${nowTimeText()}`;
      } finally {
        this._inFlight = false;
      }
    };
    
    this._timer = window.setInterval(tick, this._intervalMs);
  },

  // 更新进程数量限制（运行时）
  updateLimit(limit) {
    this._limit = limit;
  },

  // 获取当前设置
  getSettings() {
    return {
      intervalMs: this._intervalMs,
      limit: this._limit
    };
  },

  render(items, bodyEl, statusEl) {
    if (!bodyEl) return;

    if (!items || items.length === 0) {
      bodyEl.innerHTML = '<div class="process-empty">暂无进程数据</div>';
      if (statusEl) statusEl.textContent = `更新时间 ${nowTimeText()} | 0`;
      return;
    }

    const rows = items
      .map((p, idx) => {
        const pid = escapeHtml(p.pid);
        const name = escapeHtml(p.name ?? "");
        const cpu = formatCpu(p.cpu);
        const mem = formatMemMb(p.memory_mb);

        const hot = idx < 3 ? " process-row--hot" : "";

        return `
          <div class="process-row${hot}">
            <div class="process-col process-col--pid">${pid}</div>
            <div class="process-col process-col--name" title="${name}">${name}</div>
            <div class="process-col process-col--cpu">${cpu}</div>
            <div class="process-col process-col--mem">${mem}</div>
          </div>
        `;
      })
      .join("");

    bodyEl.innerHTML = rows;
    if (statusEl) {
      statusEl.textContent = `更新时间 ${nowTimeText()} | ${items.length}`;
    }
  },
};
