// src/processManager.js
// 进程管理器弹窗 - 显示详细进程信息并支持操作

import { invoke } from "@tauri-apps/api/core";

class ProcessManager {
  constructor() {
    this.modal = null;
    this.overlay = null;
    this.processes = [];
    this.sortBy = "cpu";
    this.sortAsc = false;
    this.filter = "";
    this.refreshTimer = null;
    this.selectedPid = null;
  }

  init() {
    this.createModal();
    this.bindEvents();
  }

  createModal() {
    // 创建遮罩层
    this.overlay = document.createElement("div");
    this.overlay.className = "pm-overlay";
    this.overlay.id = "process-manager-overlay";

    // 创建弹窗
    this.modal = document.createElement("div");
    this.modal.className = "pm-modal";
    this.modal.id = "process-manager-modal";
    this.modal.innerHTML = `
      <div class="pm-header">
        <h2>进程管理器</h2>
        <div class="pm-header-actions">
          <input type="text" class="pm-search" id="pm-search" placeholder="搜索进程...">
          <button class="pm-close" id="pm-close">&times;</button>
        </div>
      </div>
      <div class="pm-content">
        <div class="pm-table-container">
          <table class="pm-table">
            <thead>
              <tr>
                <th class="pm-th pm-th--sortable" data-sort="pid">PID <span class="pm-sort-indicator"></span></th>
                <th class="pm-th pm-th--sortable" data-sort="name">名称 <span class="pm-sort-indicator"></span></th>
                <th class="pm-th" data-sort="user">用户</th>
                <th class="pm-th pm-th--sortable" data-sort="cpu">CPU% <span class="pm-sort-indicator"></span></th>
                <th class="pm-th pm-th--sortable" data-sort="mem">内存 <span class="pm-sort-indicator"></span></th>
                <th class="pm-th" data-sort="state">状态</th>
                <th class="pm-th" data-sort="cmd">命令</th>
                <th class="pm-th">操作</th>
              </tr>
            </thead>
            <tbody id="pm-body"></tbody>
          </table>
        </div>
      </div>
      <div class="pm-footer">
        <div class="pm-detail" id="pm-detail">选择进程查看详情</div>
        <div class="pm-status-bar">
          <span id="pm-status">-</span>
        </div>
        <div class="pm-actions">
          <button class="pm-btn pm-btn--refresh" id="pm-refresh">刷新</button>
          <button class="pm-btn pm-btn--kill pm-btn--danger" id="pm-kill" disabled>结束进程</button>
        </div>
      </div>
    `;

    document.body.appendChild(this.overlay);
    document.body.appendChild(this.modal);
  }

  bindEvents() {
    // 关闭按钮
    document.getElementById("pm-close").addEventListener("click", () => {
      this.hide();
    });

    // 点击遮罩关闭
    this.overlay.addEventListener("click", () => {
      this.hide();
    });

    // 搜索
    const searchInput = document.getElementById("pm-search");
    searchInput.addEventListener("input", (e) => {
      this.filter = e.target.value.toLowerCase();
      this.render();
    });

    // 表头排序点击
    this.modal.querySelectorAll(".pm-th--sortable").forEach((th) => {
      th.addEventListener("click", () => {
        const sortKey = th.dataset.sort;
        if (this.sortBy === sortKey) {
          this.sortAsc = !this.sortAsc;
        } else {
          this.sortBy = sortKey;
          this.sortAsc = false;
        }
        this.updateSortIndicators();
        this.render();
      });
    });

    // 刷新按钮
    document.getElementById("pm-refresh").addEventListener("click", () => {
      this.refresh();
    });

    // 结束进程按钮
    document.getElementById("pm-kill").addEventListener("click", () => {
      this.killSelected();
    });
  }

  updateSortIndicators() {
    this.modal.querySelectorAll(".pm-th--sortable").forEach((th) => {
      const indicator = th.querySelector(".pm-sort-indicator");
      const sortKey = th.dataset.sort;
      if (sortKey === this.sortBy) {
        indicator.textContent = this.sortAsc ? " ▲" : " ▼";
        th.classList.add("pm-th--active");
      } else {
        indicator.textContent = "";
        th.classList.remove("pm-th--active");
      }
    });
  }

  show() {
    this.modal.classList.add("pm-modal--visible");
    this.overlay.classList.add("pm-overlay--visible");
    this.updateSortIndicators();
    this.refresh();
    // 启动自动刷新
    this.refreshTimer = setInterval(() => this.refresh(), 3000);
  }

  hide() {
    this.modal.classList.remove("pm-modal--visible");
    this.overlay.classList.remove("pm-overlay--visible");
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
    this.selectedPid = null;
  }

  async refresh() {
    try {
      const data = await invoke("get_process_list", { limit: 100 });
      if (Array.isArray(data)) {
        this.processes = data.map((p) => ({
          pid: p.pid,
          name: p.name || "-",
          user: p.user || "-",
          cpu: typeof p.cpu === "number" ? p.cpu : 0,
          memory_mb: typeof p.memory_mb === "number" ? p.memory_mb : 0,
          state: p.state || "-",
          cmd: p.cmd || p.name || "-",
        }));
        this.render();
      }
    } catch (e) {
      console.error("获取进程列表失败:", e);
      document.getElementById("pm-body").innerHTML =
        '<tr><td colspan="8" class="pm-error">获取进程列表失败</td></tr>';
    }
  }

  render() {
    const body = document.getElementById("pm-body");
    if (!body) return;

    // 过滤
    let list = this.processes;
    if (this.filter) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(this.filter) ||
          String(p.pid).includes(this.filter) ||
          p.user.toLowerCase().includes(this.filter)
      );
    }

    // 排序
    list.sort((a, b) => {
      let va, vb;
      switch (this.sortBy) {
        case "cpu":
          va = a.cpu;
          vb = b.cpu;
          break;
        case "mem":
          va = a.memory_mb;
          vb = b.memory_mb;
          break;
        case "pid":
          va = a.pid;
          vb = b.pid;
          break;
        case "name":
          va = a.name.toLowerCase();
          vb = b.name.toLowerCase();
          break;
        default:
          va = a.cpu;
          vb = b.cpu;
      }
      if (typeof va === "string") {
        return this.sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return this.sortAsc ? va - vb : vb - va;
    });

    // 渲染
    body.innerHTML = list
      .map((p) => {
        const cpuClass = p.cpu > 50 ? "pm-val--high" : p.cpu > 20 ? "pm-val--medium" : "";
        const memClass =
          p.memory_mb > 500 ? "pm-val--high" : p.memory_mb > 100 ? "pm-val--medium" : "";
        const selectedClass = this.selectedPid === p.pid ? "pm-row--selected" : "";

        return `
          <tr class="pm-row ${selectedClass}" data-pid="${p.pid}">
            <td class="pm-col-pid">${p.pid}</td>
            <td class="pm-col-name" title="${this.escapeHtml(p.name)}">${this.escapeHtml(p.name)}</td>
            <td class="pm-col-user">${this.escapeHtml(p.user)}</td>
            <td class="pm-col-cpu ${cpuClass}">${p.cpu.toFixed(1)}%</td>
            <td class="pm-col-mem ${memClass}">${this.formatMem(p.memory_mb)}</td>
            <td class="pm-col-state">${this.escapeHtml(p.state)}</td>
            <td class="pm-col-cmd" title="${this.escapeHtml(p.cmd)}">${this.escapeHtml(this.truncate(p.cmd, 30))}</td>
            <td class="pm-col-action">
              <button class="pm-kill-btn" data-pid="${p.pid}" title="结束进程">×</button>
            </td>
          </tr>
        `;
      })
      .join("");

    // 绑定行点击事件
    body.querySelectorAll(".pm-row").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.classList.contains("pm-kill-btn")) return;
        this.selectProcess(parseInt(row.dataset.pid, 10));
      });
    });

    // 绑定单个结束按钮
    body.querySelectorAll(".pm-kill-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        this.killProcess(parseInt(btn.dataset.pid, 10));
      });
    });

    // 更新状态
    const status = document.getElementById("pm-status");
    if (status) {
      const sortLabel = {
        cpu: "CPU",
        mem: "内存",
        pid: "PID",
        name: "名称"
      };
      const label = sortLabel[this.sortBy] || this.sortBy;
      const order = this.sortAsc ? "升序" : "降序";
      status.textContent = `${list.length} 个进程 | 排序: ${label} (${order})`;
    }
  }

  selectProcess(pid) {
    this.selectedPid = pid;
    const proc = this.processes.find((p) => p.pid === pid);
    const detail = document.getElementById("pm-detail");
    const killBtn = document.getElementById("pm-kill");

    if (proc && detail) {
      detail.textContent = `PID: ${proc.pid} | ${proc.name} | CPU: ${proc.cpu.toFixed(1)}% | 内存: ${this.formatMem(proc.memory_mb)} | 用户: ${proc.user}`;
      killBtn.disabled = false;
    }

    // 更新选中样式
    this.modal.querySelectorAll(".pm-row").forEach((row) => {
      row.classList.toggle(
        "pm-row--selected",
        parseInt(row.dataset.pid, 10) === pid
      );
    });
  }

  async killProcess(pid) {
    if (!confirm(`确定要结束进程 ${pid} 吗？`)) return;

    try {
      await invoke("kill_process", { pid });
      await this.refresh();
    } catch (e) {
      alert(`结束进程失败: ${e}`);
    }
  }

  async killSelected() {
    if (this.selectedPid === null) return;
    await this.killProcess(this.selectedPid);
    this.selectedPid = null;
    document.getElementById("pm-kill").disabled = true;
    document.getElementById("pm-detail").textContent = "选择进程查看详情";
  }

  escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  truncate(s, len) {
    if (s.length <= len) return s;
    return s.slice(0, len) + "...";
  }

  formatMem(mb) {
    if (mb >= 1024) return (mb / 1024).toFixed(1) + " GB";
    return mb.toFixed(0) + " MB";
  }
}

export const processManager = new ProcessManager();
