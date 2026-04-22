// src/terminalManager.js
import { Terminal } from "xterm";
import { FitAddon } from "xterm-addon-fit";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
// 路径/命令工具函数（尽量保持纯前端、无 Node 依赖）
function normalizePath(input) {
  if (!input) return "/";

  let p = String(input).trim();
  if (p === "") return "/";

  // 简化处理：与 fileManager/utils.js 一致，把 ~ 映射到 /home
  if (p === "~") p = "/home";
  if (p.startsWith("~/")) p = p.replace(/^~\//, "/home/");

  // 绝对化
  if (!p.startsWith("/")) p = "/" + p;

  // 规范化：去掉重复斜杠，并解析 . / ..
  const segs = p.split("/");
  const out = [];
  for (const seg of segs) {
    if (!seg || seg === ".") continue;
    if (seg === "..") {
      out.pop();
      continue;
    }
    out.push(seg);
  }
  return "/" + out.join("/");
}

function joinPath(base, rel) {
  if (!rel) return normalizePath(base);
  if (String(rel).startsWith("/")) return normalizePath(rel);
  const b = normalizePath(base || "/").replace(/\/+$/g, "");
  return normalizePath(b + "/" + rel);
}

function shSingleQuote(s) {
  // POSIX sh 安全单引号：' -> '\''
  return `'${String(s).replace(/'/g, `'\\''`)}'`;
}

function buildCdCommand(path) {
  return `cd -- ${shSingleQuote(normalizePath(path))}\r`;
}

function buildEnableOsc7CwdHookCommand() {
  // 通过 OSC 7 上报 cwd：ESC ] 7 ; file://host/path BEL
  // 这段脚本对非 bash 的 shell 基本无害（最多就是设置了一个未使用的变量）。
  // PROMPT_COMMAND 仅 bash 会在每次提示符前执行。
  return (
    "__eterminal_osc7_cwd(){ printf '\\033]7;file://%s%s\\007' \"${HOSTNAME:-localhost}\" \"$PWD\"; }; " +
    "PROMPT_COMMAND=\"__eterminal_osc7_cwd${PROMPT_COMMAND:+;${PROMPT_COMMAND}}\"; " +
    "__eterminal_osc7_cwd\r"
  );
}

function decodeFileUriToPath(uri) {
  // 期望格式：file://HOST/PATH 或 file:///PATH
  if (typeof uri !== "string") return null;
  if (!uri.startsWith("file://")) return null;
  const rest = uri.slice("file://".length);
  const slashIdx = rest.indexOf("/");
  if (slashIdx < 0) return "/";

  let pathPart = rest.slice(slashIdx); // 包含开头的 '/'
  // 只对每个 segment 做 decode，避免 decodeURIComponent 把 %2F 解成 '/'
  try {
    pathPart = pathPart
      .split("/")
      .map((seg) => {
        if (seg === "") return "";
        try {
          return decodeURIComponent(seg);
        } catch {
          return seg;
        }
      })
      .join("/");
  } catch {
    // 忽略解码失败
  }

  return normalizePath(pathPart);
}

function stripAndExtractOsc7(info, chunk) {
  // 处理 PTY 数据分片：OSC 可能跨 chunk，需要缓冲
  const prev = info._osc7Buf || "";
  let data = prev + (chunk || "");
  info._osc7Buf = "";

  let latestPath = null;

  while (true) {
    const start = data.indexOf("\u001b]7;"); // ESC ] 7 ;
    if (start < 0) break;

    // 终止符：BEL 或 ST(ESC \\)
    const endBel = data.indexOf("\u0007", start);
    const endSt = data.indexOf("\u001b\\", start);

    let end = -1;
    let termLen = 0;
    if (endBel >= 0 && (endSt < 0 || endBel < endSt)) {
      end = endBel;
      termLen = 1;
    } else if (endSt >= 0) {
      end = endSt;
      termLen = 2;
    }

    // 没有终止符：保留从 start 开始的尾巴，等待下一个 chunk
    if (end < 0) {
      info._osc7Buf = data.slice(start);
      data = data.slice(0, start);
      break;
    }

    const uri = data.slice(start + "\u001b]7;".length, end);
    const path = decodeFileUriToPath(uri);
    if (path) latestPath = path;

    // 从输出中移除该 OSC 序列
    data = data.slice(0, start) + data.slice(end + termLen);
  }

  return { clean: data, path: latestPath };
}

class TerminalManager {
  constructor(container, fileManager) {
    this.container = container; // 终端容器（如 #xterm-container）
    this.fileManager = fileManager; // 文件管理器实例
    this.terminals = new Map(); // key: tabId, value: { term, ptyId, ptyValid, unlistenOutput, unlistenClosed, fit }
    this.activeTabId = null; // 当前激活的 tab ID
    this.tabBar = null; // 标签栏 DOM 元素
    this.nextTabId = 1;

    // 终端 <-> 文件管理器 同步控制（防回环/去抖/去重）
    // - suppress: 当“终端驱动 fileManager.setCurrentPath”时，短时间内忽略同一路径的 onPathChange 回调
    // - debounce: 合并短时间内连续的 setCurrentPath，避免频繁刷新目录
    this._fmSync = {
      suppressUntil: 0,
      suppressPath: null,
      debounceTimer: null,
      pendingPath: null,
    };

    // 目录同步去抖时间（ms）
    this._fmSyncDebounceMs = 80;
  }

  // 由“终端侧”驱动 fileManager 路径同步：带去抖 + 回环抑制
  _syncFileManagerPathFromTerminal(path) {
    if (!this.fileManager) return;

    const normalized = normalizePath(path);
    if (!normalized) return;

    // 如果 fileManager 已经在这个路径，直接跳过
    if (normalizePath(this.fileManager.currentPath) === normalized) return;

    // 设置回环抑制：短时间内忽略同一路径的 onPathChange
    this._fmSync.suppressPath = normalized;
    this._fmSync.suppressUntil = Date.now() + 500;

    // 去抖：合并短时间内多次更新
    this._fmSync.pendingPath = normalized;
    if (this._fmSync.debounceTimer) {
      clearTimeout(this._fmSync.debounceTimer);
    }
    this._fmSync.debounceTimer = setTimeout(() => {
      const p = this._fmSync.pendingPath;
      this._fmSync.debounceTimer = null;

      // 只在“当前激活 tab”场景下更新 fileManager（避免后台 tab 噪声）
      if (this.activeTabId === null) return;
      this.fileManager.setCurrentPath(p);
    }, this._fmSyncDebounceMs);
  }

  // 初始化 UI：创建标签栏和初始终端
  init() {
    this.createTabBar();
    this.createNewTerminal(); // 创建第一个终端
  }

  createTabBar() {
    // 查找面板头部元素
    const panelHeader =
      this.container.parentNode.querySelector(".panel-header");
    this.tabBar = document.createElement("div");
    this.tabBar.className = "terminal-tab-bar";

    // 创建一个用于容纳标签的容器
    this.tabsContainer = document.createElement("div");
    this.tabsContainer.className = "tabs-container";
    this.tabBar.appendChild(this.tabsContainer);

    // 新建终端按钮
    const newTabBtn = document.createElement("button");
    newTabBtn.className = "new-terminal-btn";
    newTabBtn.textContent = "+";
    newTabBtn.title = "新建终端";
    newTabBtn.addEventListener("click", () => this.createNewTerminal());
    this.tabBar.appendChild(newTabBtn);

    // 将标签栏插入到面板头部
    if (panelHeader) {
      panelHeader.appendChild(this.tabBar);
    } else {
      // 如果找不到面板头部，使用原来的方式插入
      this.container.parentNode.insertBefore(this.tabBar, this.container);
    }
  }

  async createNewTerminal() {
    const tabId = this.nextTabId++;
    const termContainer = document.createElement("div");
    termContainer.className = "terminal-instance";
    termContainer.style.display = "none"; // 初始隐藏
    this.container.appendChild(termContainer);

    // 从 CSS 变量获取字体设置（由 settings.js 设置）
    const computedStyle = getComputedStyle(document.documentElement);
    const fontFamily = computedStyle.getPropertyValue('--terminal-font').trim() || "'SF Mono', monospace";
    const fontSizeStr = computedStyle.getPropertyValue('--terminal-font-size').trim() || '14px';
    const fontSize = parseInt(fontSizeStr, 10) || 14;

    // 创建 xterm 实例
    const term = new Terminal({
      cursorBlink: true,
      convertEol: true,
      allowTransparency: true,
      theme: { background: "rgba(0,0,0,0.1)" },
      fontFamily: fontFamily,
      fontSize: fontSize,
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(termContainer);

    // 拦截 F11/F12 按键，不让 xterm 处理，让它们传递给窗口
    // F11 转义序列是 \x1b[23~, F12 是 \x1b[24~
    term.onKey((e) => {
      const match = e.domEvent;
      if (match.key === 'F11' || match.key === 'F12') {
        // 阻止发送到 PTY
        e.preventDefault();
        // 手动触发窗口级事件，让 index.html 的处理器能收到
        const event = new KeyboardEvent('keydown', {
          key: match.key,
          code: match.code,
          bubbles: true
        });
        document.dispatchEvent(event);
      }
    });

    fit.fit();

    // 创建 PTY
    let ptyId = null;
    let ptyValid = false;
    let unlistenOutput = null,
      unlistenClosed = null;

    try {
      // 优先使用 bash（更容易做 PROMPT_COMMAND/OSC 7 工作目录上报），失败则回退到 sh
      try {
        // 先走 PATH（更通用）
        ptyId = await invoke("pty_spawn", { cmd: "bash", args: ["-l"] });
      } catch (e1) {
        try {
          // 常见位置
          ptyId = await invoke("pty_spawn", { cmd: "/bin/bash", args: ["-l"] });
        } catch (e2) {
          console.warn("bash 启动失败，回退到 /bin/sh", e1, e2);
          ptyId = await invoke("pty_spawn", { cmd: "/bin/sh", args: ["-l"] });
        }
      }

      ptyValid = true;
      await invoke("pty_resize", {
        id: ptyId,
        cols: term.cols,
        rows: term.rows,
      });

      // 启用“当前工作目录”上报（OSC 7: ESC ] 7 ; file://host/path BEL）
      // 注意：非 bash 的 shell 可能不会消费 PROMPT_COMMAND，但这段命令不会影响正常使用。
      await invoke("pty_write", {
        id: ptyId,
        data: buildEnableOsc7CwdHookCommand(),
      }).catch((e) => console.warn("启用 OSC7 cwd hook 失败", e));

      // 监听输出：从 PTY 输出中解析 OSC 7 的 cwd 并同步文件管理器
      unlistenOutput = await listen("pty-output", (event) => {
        if (event.payload.id === ptyId && ptyValid) {
          const clean = this.handlePtyOutputAndMaybeSyncCwd(tabId, event.payload.data);
          term.write(clean);
        }
      });
      unlistenClosed = await listen("pty-closed", (event) => {
        if (event.payload.id === ptyId) {
          ptyValid = false;
          term.write("\r\n[进程已退出]\r\n");
          // 清理监听
          unlistenOutput?.();
          unlistenClosed?.();
        }
      });
    } catch (e) {
      console.warn("PTY 创建失败，使用回退模式", e);
    }

    // 存储终端信息
    const terminalInfo = {
      term,
      ptyId,
      ptyValid,
      unlistenOutput,
      unlistenClosed,
      fit,
      container: termContainer,
      // 记录该 tab 的工作目录（用于和文件管理器同步）。
      // 这里默认从 / 开始；如果存在已激活终端，下面会继承它的目录。
      currentDirectory: "/",
    };
    this.terminals.set(tabId, terminalInfo);

    // 添加标签按钮
    this.createTabButton(tabId);
    // 如果存在当前激活的终端，则新终端继承其工作目录
    if (this.activeTabId !== null) {
      const activeInfo = this.terminals.get(this.activeTabId);
      if (activeInfo) {
        terminalInfo.currentDirectory = activeInfo.currentDirectory;
        // 向新终端的 PTY 发送 cd 命令（如果 PTY 有效）
        if (ptyId && ptyValid) {
          setTimeout(() => {
            term.reset();
            // 使用更安全的方式发送 cd 命令
            const path = terminalInfo.currentDirectory;
            const cdCommand = buildCdCommand(path);
            invoke("pty_write", {
              id: ptyId,
              data: cdCommand,
            }).catch(console.error);
            // 然后执行 clear 命令清除所有内容
            setTimeout(() => {
              invoke("pty_write", {
                id: ptyId,
                data: "clear\r",
              }).catch(console.error);
            }, 50);
          }, 50);
        }
      }
    }
    // 总是激活新创建的终端，而不是只在第一个终端时激活
    this.activateTerminal(tabId);
    // 如果是第一个终端，激活它
    /*  if (this.activeTabId === null) {
            this.activateTerminal(tabId);
        } else {
            termContainer.style.display = 'none';
        }*/

    // 绑定数据事件（处理 cd 等）
    this.bindTerminalEvents(tabId, terminalInfo);
  }

  createTabButton(tabId) {
    const btn = document.createElement("button");
    btn.className = "terminal-tab";
    btn.textContent = `终端 ${tabId}`;
    btn.setAttribute("data-tab-id", tabId);
    btn.addEventListener("click", () => this.activateTerminal(tabId));

    const closeBtn = document.createElement("span");
    closeBtn.className = "tab-close";
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      this.closeTerminal(tabId);
    });
    btn.appendChild(closeBtn);

    this.tabsContainer.appendChild(btn); // 改为添加到 tabsContainer
    return btn;
  }

  activateTerminal(tabId) {
    if (this.activeTabId === tabId) return;
    // 隐藏当前终端
    if (this.activeTabId !== null) {
      const old = this.terminals.get(this.activeTabId);
      if (old) old.container.style.display = "none";
      const oldBtn = this.tabBar.querySelector(
        `.terminal-tab[data-tab-id="${this.activeTabId}"]`,
      );
      oldBtn?.classList.remove("active");
    }
    // 显示新终端
    const newTerm = this.terminals.get(tabId);
    if (newTerm) {
      newTerm.container.style.display = "block";
      newTerm.fit.fit(); // 适应容器大小
      newTerm.term.focus();

      // 更新激活按钮样式
      const newBtn = this.tabBar.querySelector(
        `.terminal-tab[data-tab-id="${tabId}"]`,
      );
      newBtn?.classList.add("active");

      this.activeTabId = tabId;
      // 同步文件管理器到该终端的工作目录
      this.syncFileManagerToTerminal(tabId);
    }
  }

  // 从 PTY 输出中解析 OSC 7 当前目录，并同步到文件管理器
  // 返回值：
  // - clean: 去除了 OSC 7 控制序列后的输出（用于写入 xterm）
  handlePtyOutputAndMaybeSyncCwd(tabId, raw) {
    const info = this.terminals.get(tabId);
    if (!info) return raw || "";

    const { clean, path } = stripAndExtractOsc7(info, raw);
    if (path && path !== info.currentDirectory) {
      info.currentDirectory = path;
      if (this.activeTabId === tabId && this.fileManager) {
        // 同步文件管理器（仅当该 tab 激活时）
        this._syncFileManagerPathFromTerminal(path);
      }
    }

    return clean;
  }

  bindTerminalEvents(tabId, info) {
    const { term, ptyId, ptyValid } = info;
    let inputBuffer = "";

    term.onData(async (data) => {
      // 处理功能键（F11/F12 仍可全局处理，但这里只负责终端内数据）
      // 如果是 cd 命令且当前使用 PTY，我们需要同步目录变更
      if (data === "\r" || data === "\n") {
        const cmd = inputBuffer.trim();
        if (cmd.startsWith("cd ")) {
          const newPath = cmd.substring(3).trim();
          await this.handleCdInTerminal(tabId, newPath);
        }
        inputBuffer = "";
      } else {
        inputBuffer += data;
      }

      if (ptyId && ptyValid) {
        await invoke("pty_write", { id: ptyId, data }).catch((e) => {
          console.error("PTY 写入失败", e);
        });
      } else {
        // 非 PTY 模式（回退）处理命令
        if (data === "\r" || data === "\n") {
          const cmd = inputBuffer.trim();
          if (cmd) {
            try {
              const out = await invoke("run_curdir_command", { cmd });
              term.write(out + "\r\n");
            } catch (err) {
              term.write(`[错误] ${err}\r\n`);
            }
          }
          inputBuffer = "";
        }
      }
    });

    // 监听 PTY 输出（已通过全局事件处理，但这里可额外处理目录同步）
    // 其实不需要额外处理，因为 PTY 输出已经由全局事件写入 term
  }
  async handleCdInTerminal(tabId, newPath) {
    const info = this.terminals.get(tabId);
    if (!info) return;

    // 解析路径（相对/绝对）并更新存储的工作目录
    let targetPath = newPath;
    if (!targetPath.startsWith("/")) {
      if (targetPath === "..") {
        // 上级
        const parts = info.currentDirectory.split("/");
        parts.pop();
        targetPath = parts.join("/") || "/";
      } else {
        // 相对路径
        targetPath = normalizePath(joinPath(info.currentDirectory, newPath));
      }
    }

    // 更新记录
    info.currentDirectory = targetPath;
    // 如果当前激活的是这个终端，同步文件管理器
    if (this.activeTabId === tabId) {
      this._syncFileManagerPathFromTerminal(targetPath);
    }
  }

  async closeTerminal(tabId) {
    const info = this.terminals.get(tabId);
    if (!info) return;

    // 关闭 PTY
    if (info.ptyId && info.ptyValid) {
      await invoke("pty_kill", { id: info.ptyId }).catch(console.error);
    }
    // 移除事件监听
    info.unlistenOutput?.();
    info.unlistenClosed?.();
    // 销毁终端
    info.term.dispose();
    info.container.remove();
    // 移除标签按钮
    const btn = this.tabBar.querySelector(
      `.terminal-tab[data-tab-id="${tabId}"]`,
    );
    btn?.remove();
    this.terminals.delete(tabId);

    // 如果关闭的是当前激活终端，切换到其他终端或创建新终端
    if (this.activeTabId === tabId) {
      const remaining = Array.from(this.terminals.keys());
      if (remaining.length > 0) {
        this.activateTerminal(remaining[0]);
      } else {
        // 没有终端了，创建一个新的
        await this.createNewTerminal();
      }
    }
  }

  syncFileManagerToTerminal(tabId) {
    const info = this.terminals.get(tabId);
    if (info && this.fileManager) {
      this._syncFileManagerPathFromTerminal(info.currentDirectory);
    }
  }

  // 外部调用：文件管理器目录变更时，向当前激活终端发送 cd 命令
  onFileManagerPathChange(newPath) {
    const normalized = normalizePath(newPath);

    // 防回环：如果这是刚刚由“终端侧同步 fileManager”触发的同一路径更新，则忽略
    if (
      this._fmSync?.suppressPath &&
      Date.now() < this._fmSync.suppressUntil &&
      normalized === this._fmSync.suppressPath
    ) {
      return;
    }

    if (this.activeTabId !== null) {
      const info = this.terminals.get(this.activeTabId);
      if (info) {
        // 去重：相同目录不重复发送 cd
        if (normalizePath(info.currentDirectory) === normalized) {
          return;
        }

        // 更新终端工作目录记录
        info.currentDirectory = normalized;

        // 向 PTY 发送 cd 命令（如果有）
        if (info.ptyId && info.ptyValid) {
          const cdCommand = buildCdCommand(normalized);
          invoke("pty_write", { id: info.ptyId, data: cdCommand }).catch(console.error);
        } else {
          // 非 PTY 模式，模拟命令（仍然做基本的路径规范化和转义显示）
          const safe = normalized.replace(/"/g, "\\\"");
          info.term.write(`\rcd "${safe}"\r`);
        }
      }
    }
  }
}

export default TerminalManager;
