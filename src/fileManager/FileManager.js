/**
 * 文件管理器核心类
 */
import { invoke } from "@tauri-apps/api/core";
import { fileOperations } from "./fileOperations.js";
import { createHeader } from "./ui.js";
import { setupKeyboardListeners } from "./events.js";
import {
  setupContextMenu,
  openFile,
  copyFile,
  cutFile,
  pasteFile,
  renameFile,
  deleteFile,
  createNewDirectory,
  createNewFile,
  showNotification,
} from "./operations.js";
import { normalizePath, joinPath } from "./utils.js";

export class FileManager {
  constructor() {
    /**
     * 初始化文件面板构造函数
     * 设置DOM元素、状态变量和其他模块引用
     */
    // DOM元素
    this.panel = null;          // 面板主容器元素
    this.pathDisplay = null;    // 路径显示元素
    this.content = null;        // 内容显示区域
    this.closeBtn = null;       // 关闭按钮元素

 // 状态变量
 this.currentPath = "/"; // 当前路径，默认为根目录
 this.isVisible = true; // 面板可见性状态（默认显示）
 this.pathHistory = ["/"]; // 路历历史记录数组
 this.historyIndex = 0; // 历史记录当前索引
 this.viewMode = "grid"; // 视图模式，默认为网格视图
 this.onPathChange = null; // 路径变化回调函数

    // 引用其他模块
    this.terminalManager = null;    // 终端管理器模块引用
    this.fileOperations = fileOperations;  // 文件操作模块引用
  }

  /**
   * 初始化文件管理器
   */
  init() {
    this.createPanel();
    setupKeyboardListeners(this);
    setupContextMenu(this);
    window.addEventListener("resize", () => this.handleResizeAll());
  }

 /**
 * 创建文件管理器面板
 */
 createPanel() {
 // 创建主面板
 this.panel = document.createElement("div");
 this.panel.className = "file-manager-panel";

 // 创建头部
 const header = createHeader(this);

 // 创建主体容器（侧边栏 + 内容）
 const mainContainer = document.createElement("div");
 mainContainer.className = "file-manager-main";

 // 创建侧边栏
 this.sidebar = this.createSidebar();

 // 创建内容区域
 this.content = document.createElement("div");
 this.content.className = "file-manager-content grid-view";

 // 组装主体
 mainContainer.appendChild(this.sidebar);
 mainContainer.appendChild(this.content);

 // 组装面板
 this.panel.appendChild(header);
 this.panel.appendChild(mainContainer);

 // 添加到底部区域
 const bottomSection = document.querySelector(".bottom-section");
 if (bottomSection) {
 bottomSection.appendChild(this.panel);
 }
 }

  /**
   * 创建侧边栏
   */
  createSidebar() {
    const sidebar = document.createElement("div");
    sidebar.className = "file-manager-sidebar";

    // 常用位置
    const placesSection = document.createElement("div");
    placesSection.className = "sidebar-section";
    placesSection.innerHTML = `
      <div class="sidebar-section-title">常用位置</div>
      <div class="sidebar-item" data-path="/">
        <span class="sidebar-icon">🏠</span>
        <span class="sidebar-text">根目录</span>
      </div>
      <div class="sidebar-item" data-path="/home">
        <span class="sidebar-icon">👤</span>
        <span class="sidebar-text">主目录</span>
      </div>
      <div class="sidebar-item" data-path="/home/${this.getUserName()}">
        <span class="sidebar-icon">📁</span>
        <span class="sidebar-text">用户目录</span>
      </div>
    `;

    // 快捷访问
    const quickSection = document.createElement("div");
    quickSection.className = "sidebar-section";
    quickSection.innerHTML = `
      <div class="sidebar-section-title">快捷访问</div>
      <div class="sidebar-item" data-path="/tmp">
        <span class="sidebar-icon">📋</span>
        <span class="sidebar-text">临时文件</span>
      </div>
      <div class="sidebar-item" data-path="/var/log">
        <span class="sidebar-icon">📝</span>
        <span class="sidebar-text">系统日志</span>
      </div>
      <div class="sidebar-item" data-path="/etc">
        <span class="sidebar-icon">⚙️</span>
        <span class="sidebar-text">配置文件</span>
      </div>
    `;

    // 书签区域（可扩展）
    this.bookmarksSection = document.createElement("div");
    this.bookmarksSection.className = "sidebar-section";
    this.bookmarksSection.innerHTML = `
      <div class="sidebar-section-title">
        书签
        <button class="add-bookmark-btn" title="添加当前目录到书签">+</button>
      </div>
      <div class="bookmarks-list"></div>
    `;

    // 加载已保存的书签
    this.loadBookmarks();

    sidebar.appendChild(placesSection);
    sidebar.appendChild(quickSection);
    sidebar.appendChild(this.bookmarksSection);

    // 绑定点击事件
    this.bindSidebarEvents(sidebar);

    return sidebar;
  }

  /**
   * 获取当前用户名
   */
  getUserName() {
    // 尝试从环境变量或路径获取
    const homePath = '/home/';
    if (this.currentPath && this.currentPath.startsWith(homePath)) {
      const parts = this.currentPath.split('/');
      if (parts.length >= 3) return parts[2];
    }
    return 'arrow'; // 默认用户名
  }

  /**
   * 绑定侧边栏事件
   */
  bindSidebarEvents(sidebar) {
    // 路径导航点击
    sidebar.querySelectorAll('.sidebar-item[data-path]').forEach(item => {
      item.addEventListener('click', () => {
        const path = item.dataset.path;
        if (path) {
          this.navigateToPath(path);
          this.highlightSidebarItem(path);
        }
      });
    });

    // 添加书签按钮
    const addBtn = sidebar.querySelector('.add-bookmark-btn');
    if (addBtn) {
      addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.addBookmark(this.currentPath);
      });
    }
  }

  /**
   * 高亮侧边栏当前路径
   */
  highlightSidebarItem(path) {
    if (!this.sidebar) return;
    this.sidebar.querySelectorAll('.sidebar-item').forEach(item => {
      item.classList.remove('active');
      if (item.dataset.path === path) {
        item.classList.add('active');
      }
    });
  }

  /**
   * 添加书签
   */
  addBookmark(path) {
    if (!path || path === '/') return;

    let bookmarks = this.getBookmarks();
    if (!bookmarks.includes(path)) {
      bookmarks.push(path);
      localStorage.setItem('fileManagerBookmarks', JSON.stringify(bookmarks));
      this.renderBookmarks();
      showNotification(this, `已添加书签: ${path}`, 'success');
    }
  }

  /**
   * 移除书签
   */
  removeBookmark(path) {
    let bookmarks = this.getBookmarks();
    bookmarks = bookmarks.filter(b => b !== path);
    localStorage.setItem('fileManagerBookmarks', JSON.stringify(bookmarks));
    this.renderBookmarks();
  }

  /**
   * 获取书签列表
   */
  getBookmarks() {
    try {
      return JSON.parse(localStorage.getItem('fileManagerBookmarks') || '[]');
    } catch {
      return [];
    }
  }

  /**
   * 加载书签
   */
  loadBookmarks() {
    this.renderBookmarks();
  }

  /**
   * 渲染书签列表
   */
  renderBookmarks() {
    if (!this.bookmarksSection) return;

    const list = this.bookmarksSection.querySelector('.bookmarks-list');
    if (!list) return;

    const bookmarks = this.getBookmarks();
    
    if (bookmarks.length === 0) {
      list.innerHTML = '<div class="no-bookmarks">暂无书签</div>';
      return;
    }

    list.innerHTML = bookmarks.map(path => {
      const name = path.split('/').pop() || path;
      return `
        <div class="sidebar-item bookmark-item" data-path="${path}">
          <span class="sidebar-icon">🔖</span>
          <span class="sidebar-text" title="${path}">${name}</span>
          <button class="remove-bookmark-btn" data-path="${path}" title="移除书签">×</button>
        </div>
      `;
    }).join('');

    // 绑定书签点击事件
    list.querySelectorAll('.sidebar-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (!e.target.classList.contains('remove-bookmark-btn')) {
          const path = item.dataset.path;
          if (path) {
            this.navigateToPath(path);
            this.highlightSidebarItem(path);
          }
        }
      });
    });

    // 绑定移除按钮事件
    list.querySelectorAll('.remove-bookmark-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const path = btn.dataset.path;
        this.removeBookmark(path);
      });
    });
  }

/**
* 显示文件管理器
*/
show() {
if (!this.isVisible) {
this.panel.classList.remove("hidden");
this.isVisible = true;
}
// 加载当前目录，但不添加到历史记录（避免F11切换时污染历史）
this.loadDirectory(this.currentPath, false);
}

  /**
   * 隐藏文件管理器
   */
  hide() {
    if (this.isVisible) {
      this.panel.classList.add("hidden");
      this.isVisible = false;
    }
  }

  /**
   * 切换文件管理器显示状态
   */
  toggle() {
    if (this.isVisible) {
      this.hide();
    } else {
      this.show();
    }
  }

  /**
   * 导航到指定路径
   */
  async navigateToPath(path) {
    try {
      // 规范化路径
      let normalizedPath = normalizePath(path);

      // 如果是相对路径，基于当前路径拼接
      if (!path.startsWith("/")) {
        normalizedPath = joinPath(this.currentPath, path);
      }

      // 验证路径是否有效
      if (!normalizedPath || normalizedPath === "") {
        normalizedPath = "/";
      }

      // 加载目录
      await this.loadDirectory(normalizedPath);

      // 更新路径输入框
      const pathInput = this.panel.querySelector(".path-input");
      if (pathInput) {
        pathInput.value = normalizedPath;
      }
    } catch (error) {
      console.error("导航到路径失败:", error);
      this.showError(`导航到路径失败: ${error}`);
    }
  }

  /**
   * 后退到上一个路径
   */
  goBack() {
    if (this.historyIndex > 0) {
      this.historyIndex--;
      const path = this.pathHistory[this.historyIndex];
      this.loadDirectory(path, false);
    }
  }

  /**
   * 前进到下一个路径
   */
  goForward() {
    if (this.historyIndex < this.pathHistory.length - 1) {
      this.historyIndex++;
      const path = this.pathHistory[this.historyIndex];
      this.loadDirectory(path, false);
    }
  }

  /**
   * 上级目录
   */
  goUp() {
    if (this.currentPath === "/") {
      return;
    }

    const parentPath = normalizePath(joinPath(this.currentPath, ".."));
    this.navigateToPath(parentPath);
  }

  /**
   * 刷新当前目录
   */
  refresh() {
    this.loadDirectory(this.currentPath, false);
  }

  /**
   * 加载目录内容
   */
  async loadDirectory(path, addToHistory = true) {
    try {
      // 规范化路径
      let normalizedPath = normalizePath(path);

      // 确保路径有效
      if (!normalizedPath || normalizedPath === "") {
        normalizedPath = "/";
      }

  // 更新当前路径
  this.currentPath = normalizedPath;
  this.pathDisplay.textContent = normalizedPath;

  // 更新侧边栏高亮
  this.highlightSidebarItem(normalizedPath);

  // 更新路径输入框
      const pathInput = this.panel.querySelector(".path-input");
      if (pathInput) {
        pathInput.value = normalizedPath;
      }

      // 管理历史记录
      if (addToHistory) {
        this.updateHistory(normalizedPath);
      }

      // 通知路径变化
      if (this.onPathChange && addToHistory) {
        this.onPathChange(normalizedPath);
      }

      // 获取目录内容
      const files = await invoke("list_directory", { path: normalizedPath });

      // 根据视图模式渲染
      if (this.viewMode === "list") {
        const { renderFileList } = await import("./ui.js");
        renderFileList(this, files);
      } else {
        const { renderFileGrid } = await import("./ui.js");
        renderFileGrid(this, files);
      }
    } catch (error) {
      console.error("加载目录失败:", error);
      this.showError(`加载目录失败: ${error}`);
    }
  }

  /**
   * 更新历史记录
   */
  updateHistory(path) {
    if (this.historyIndex < this.pathHistory.length - 1) {
      this.pathHistory = this.pathHistory.slice(0, this.historyIndex + 1);
    }

    this.pathHistory.push(path);
    this.historyIndex = this.pathHistory.length - 1;
  }

  /**
   * 显示错误信息
   */
  showError(message) {
    this.content.innerHTML = `<div class="error-message">${message}</div>`;
  }

  /**
   * 设置视图模式
   */
  async setViewMode(mode) {
    if (mode !== "list" && mode !== "grid") {
      console.warn("无效的视图模式:", mode);
      return;
    }

    this.viewMode = mode;

    // 更新按钮状态
    const viewButtons = this.panel.querySelectorAll(".view-btn");
    viewButtons.forEach((btn) => {
      btn.classList.remove("active");
    });

    const activeBtn = this.panel.querySelector(
      `.view-btn[title="${mode === "list" ? "列表视图" : "网格视图"}"]`,
    );
    if (activeBtn) {
      activeBtn.classList.add("active");
    }

    // 重新加载当前目录以应用新的视图模式
    await this.loadDirectory(this.currentPath, false);
  }

  /**
   * 设置路径变化回调函数
   */
  setOnPathChange(callback) {
    this.onPathChange = callback;
  }

  /**
   * 设置终端管理器引用
   */
  setTerminalManager(terminalManager) {
    this.terminalManager = terminalManager;
  }

  /**
   * 设置当前路径
   */
  setCurrentPath(path) {
    this.currentPath = path;
    this.pathDisplay.textContent = path;
    const pathInput = this.panel?.querySelector(".path-input");
    if (pathInput) pathInput.value = path;
    if (this.isVisible) {
      this.loadDirectory(path, false);
    }
  }

  /**
   * 处理所有终端的尺寸调整
   */
  handleResizeAll() {
    if (!this.terminalManager) return;

    for (const [id, info] of this.terminalManager.terminals) {
      if (info.container.style.display !== "none") {
        info.fit.fit();
        if (info.ptyId && info.ptyValid) {
          invoke("pty_resize", {
            id: info.ptyId,
            cols: info.term.cols,
            rows: info.term.rows,
          }).catch(console.error);
        }
      }
    }
  }

  /**
   * 按指定方式排序文件
   */
  async sortBy(sortBy) {
    try {
      // 获取当前目录内容
      const files = await invoke("list_directory", { path: this.currentPath });

      // 按指定方式排序
      const sortedFiles = files.sort((a, b) => {
        switch (sortBy) {
          case "name":
            return a.name.localeCompare(b.name);
          case "date":
            // 这里需要文件修改时间，暂时按名称排序作为替代
            return a.name.localeCompare(b.name);
          case "size":
            return b.size - a.size;
          default:
            return a.name.localeCompare(b.name);
        }
      });

      // 重新渲染
      if (this.viewMode === "list") {
        const { renderFileList } = await import("./ui.js");
        renderFileList(this, sortedFiles);
      } else {
        const { renderFileGrid } = await import("./ui.js");
        renderFileGrid(this, sortedFiles);
      }

      this.showNotification(`已按${this.getSortLabel(sortBy)}排序`);
    } catch (error) {
      console.error("排序失败:", error);
      this.showError(`排序失败: ${error}`);
    }
  }

  /**
   * 获取排序方式的中文名称
   */
  getSortLabel(sortBy) {
    const labels = {
      name: "名称",
      date: "日期",
      size: "大小",
    };
    return labels[sortBy] || "名称";
  }

  /**
   * 打开文件或目录
   */
  async openFile(path, isDir) {
    openFile(this, path, isDir);
  }

  /**
   * 复制文件
   */
  copyFile(path) {
    copyFile(this, path);
  }

  /**
   * 剪切文件
   */
  cutFile(path) {
    cutFile(this, path);
  }

  /**
   * 粘贴文件
   */
  async pasteFile(targetPath) {
    pasteFile(this, targetPath);
  }

  /**
   * 重命名文件
   */
  async renameFile(path, oldName) {
    renameFile(this, path, oldName);
  }

  /**
   * 删除文件
   */
  async deleteFile(path) {
    deleteFile(this, path);
  }

  /**
   * 创建新目录
   */
  async createNewDirectory() {
    createNewDirectory(this);
  }

  /**
   * 创建新文件
   */
  async createNewFile() {
    createNewFile(this);
  }

  /**
   * 显示通知
   */
  showNotification(message, isError = false) {
    showNotification(this, message, isError);
  }
}
