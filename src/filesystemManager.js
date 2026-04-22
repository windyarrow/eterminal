// src/filesystemManager.js
// 文件系统管理器弹窗 - 显示磁盘/文件系统信息

import { invoke } from "@tauri-apps/api/core";

class FilesystemManager {
  constructor() {
    this.modal = null;
    this.overlay = null;
    this.filesystems = [];
    this.sortBy = "mount_point";
    this.sortAsc = true;
    this.refreshTimer = null;
  }

  init() {
    this.createModal();
    this.bindEvents();
  }

  createModal() {
    // 创建遮罩层
    this.overlay = document.createElement("div");
    this.overlay.className = "fm-overlay";
    this.overlay.id = "filesystem-manager-overlay";

    // 创建弹窗
    this.modal = document.createElement("div");
    this.modal.className = "fm-modal";
    this.modal.id = "filesystem-manager-modal";
    this.modal.innerHTML = `
      <div class="fm-header">
        <h2>文件系统管理器</h2>
        <div class="fm-header-actions">
          <button class="fm-close" id="fm-close">&times;</button>
        </div>
      </div>
      <div class="fm-content">
        <div class="fm-table-container">
          <table class="fm-table">
            <thead>
              <tr>
                <th class="fm-th fm-th--sortable" data-sort="device">设备 <span class="fm-sort-indicator"></span></th>
                <th class="fm-th fm-th--sortable" data-sort="mount_point">目录 <span class="fm-sort-indicator"></span></th>
                <th class="fm-th fm-th--sortable" data-sort="fs_type">类型 <span class="fm-sort-indicator"></span></th>
                <th class="fm-th fm-th--sortable" data-sort="total_gb">总计 <span class="fm-sort-indicator"></span></th>
                <th class="fm-th fm-th--sortable" data-sort="available_gb">可用 <span class="fm-sort-indicator"></span></th>
                <th class="fm-th fm-th--sortable" data-sort="used_gb">已用 <span class="fm-sort-indicator"></span></th>
                <th class="fm-th">使用率</th>
              </tr>
            </thead>
            <tbody id="fm-body"></tbody>
          </table>
        </div>
      </div>
      <div class="fm-footer">
        <div class="fm-status" id="fm-status">-</div>
        <button class="fm-btn fm-btn--refresh" id="fm-refresh">刷新</button>
      </div>
    `;

    document.body.appendChild(this.overlay);
    document.body.appendChild(this.modal);
  }

  bindEvents() {
    // 关闭按钮
    document.getElementById("fm-close").addEventListener("click", () => {
      this.hide();
    });

    // 点击遮罩关闭
    this.overlay.addEventListener("click", () => {
      this.hide();
    });

    // 表头排序点击
    this.modal.querySelectorAll(".fm-th--sortable").forEach((th) => {
      th.addEventListener("click", () => {
        const sortKey = th.dataset.sort;
        if (this.sortBy === sortKey) {
          this.sortAsc = !this.sortAsc;
        } else {
          this.sortBy = sortKey;
          this.sortAsc = true;
        }
        this.updateSortIndicators();
        this.render();
      });
    });

    // 刷新按钮
    document.getElementById("fm-refresh").addEventListener("click", () => {
      this.refresh();
    });
  }

  updateSortIndicators() {
    this.modal.querySelectorAll(".fm-th--sortable").forEach((th) => {
      const indicator = th.querySelector(".fm-sort-indicator");
      const sortKey = th.dataset.sort;
      if (sortKey === this.sortBy) {
        indicator.textContent = this.sortAsc ? " ▲" : " ▼";
        th.classList.add("fm-th--active");
      } else {
        indicator.textContent = "";
        th.classList.remove("fm-th--active");
      }
    });
  }

  show() {
    this.modal.classList.add("fm-modal--visible");
    this.overlay.classList.add("fm-overlay--visible");
    this.updateSortIndicators();
    this.refresh();
    // 启动自动刷新
    this.refreshTimer = setInterval(() => this.refresh(), 5000);
  }

  hide() {
    this.modal.classList.remove("fm-modal--visible");
    this.overlay.classList.remove("fm-overlay--visible");
    if (this.refreshTimer) {
      clearInterval(this.refreshTimer);
      this.refreshTimer = null;
    }
  }

  async refresh() {
    try {
      const data = await invoke("get_filesystem_list");
      if (Array.isArray(data)) {
        this.filesystems = data;
        this.render();
      }
    } catch (e) {
      console.error("获取文件系统列表失败:", e);
      document.getElementById("fm-body").innerHTML =
        '<tr><td colspan="7" class="fm-error">获取文件系统列表失败</td></tr>';
    }
  }

  render() {
    const body = document.getElementById("fm-body");
    if (!body) return;

    // 排序
    let list = [...this.filesystems];
    list.sort((a, b) => {
      let va = a[this.sortBy];
      let vb = b[this.sortBy];
      
      if (typeof va === "string") {
        return this.sortAsc ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      return this.sortAsc ? va - vb : vb - va;
    });

    // 渲染
    body.innerHTML = list
      .map((fs) => {
        const usageClass =
          fs.usage_percent > 90
            ? "fm-val--critical"
            : fs.usage_percent > 70
            ? "fm-val--warning"
            : "";

        return `
          <tr class="fm-row">
            <td class="fm-col-device" title="${this.escapeHtml(fs.device)}">${this.escapeHtml(fs.device)}</td>
            <td class="fm-col-mount" title="${this.escapeHtml(fs.mount_point)}">${this.escapeHtml(fs.mount_point)}</td>
            <td class="fm-col-type">${this.escapeHtml(fs.fs_type)}</td>
            <td class="fm-col-total">${fs.total_gb.toFixed(1)} GB</td>
            <td class="fm-col-available">${fs.available_gb.toFixed(1)} GB</td>
            <td class="fm-col-used">${fs.used_gb.toFixed(1)} GB</td>
            <td class="fm-col-usage">
              <div class="fm-usage-bar">
                <div class="fm-usage-fill ${usageClass}" style="width: ${fs.usage_percent}%"></div>
                <span class="fm-usage-text">${fs.usage_percent.toFixed(1)}%</span>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");

    // 更新状态
    const status = document.getElementById("fm-status");
    if (status) {
      const totalSize = list.reduce((sum, fs) => sum + fs.total_gb, 0);
      const totalUsed = list.reduce((sum, fs) => sum + fs.used_gb, 0);
      status.textContent = `${list.length} 个文件系统 | 总计: ${totalSize.toFixed(1)} GB | 已用: ${totalUsed.toFixed(1)} GB`;
    }
  }

  escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
}

export const filesystemManager = new FilesystemManager();
