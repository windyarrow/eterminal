/**
 * 文件操作模块
 */
import { invoke } from "@tauri-apps/api/core";
import { joinPath, formatFileSize, getFileType } from "./utils.js";

/**
 * 菜单项图标映射
 */
const MENU_ICONS = {
  open: "▶",
  copy: "📋",
  cut: "✂️",
  paste: "📌",
  rename: "✏️",
  delete: "🗑️",
  newFile: "📄",
  newDir: "📁",
  refresh: "🔄",
  sort: "📊",
  view: "👁️",
  properties: "ℹ️",
  up: "⬆️",
  path: "🔗",
  terminal: "💻",
  favorites: "⭐",
  openWith: "🚀",
  info: "📋",
};

/**
 * 设置文件操作上下文菜单
 */
export function setupContextMenu(fileManager) {
  // 监听右键点击事件
  fileManager.content.addEventListener("contextmenu", (e) => {
    e.preventDefault();

    // 获取点击的文件项
    const fileItem = e.target.closest(".file-item, .file-grid-item");

    // 获取点击位置
    const x = e.clientX;
    const y = e.clientY;

    if (fileItem) {
      // 点击的是文件项，显示文件操作菜单
      const fileName = fileItem
        .querySelector(".file-name, .file-grid-name")
        .textContent.trim();
      const isDir = fileItem.classList.contains("directory");
      const filePath = joinPath(fileManager.currentPath, fileName);

      showContextMenu(fileManager, x, y, {
        fileName,
        isDir,
        filePath,
      });
    } else {
      // 点击的是空白处，显示目录操作菜单
      showContextMenu(fileManager, x, y, {
        isDir: true,
        filePath: fileManager.currentPath,
      });
    }
  });

  // 点击其他地方时关闭菜单
  document.addEventListener("click", () => {
    hideContextMenu();
  });
}

/**
 * 调整菜单位置，确保不超出屏幕边界
 */
function adjustMenuPosition(menu, x, y) {
  // 先临时设置位置以获取尺寸
  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
  menu.style.visibility = 'hidden';
  document.body.appendChild(menu);

  const rect = menu.getBoundingClientRect();
  const menuWidth = rect.width;
  const menuHeight = rect.height;

  // 先移除，后面会重新添加
  menu.remove();
  menu.style.visibility = '';

  // 水平方向：超出右边界则左对齐
  if (x + menuWidth > window.innerWidth) {
    x = Math.max(0, window.innerWidth - menuWidth - 5);
  }
  // 垂直方向：超出下边界则上对齐
  if (y + menuHeight > window.innerHeight) {
    y = Math.max(0, window.innerHeight - menuHeight - 5);
  }

  menu.style.left = `${x}px`;
  menu.style.top = `${y}px`;
}

/**
 * 显示上下文菜单
 */
function showContextMenu(fileManager, x, y, fileInfo) {
  // 移除已存在的菜单
  hideContextMenu();

  // 创建菜单容器
  const menu = document.createElement("div");
  menu.className = "context-menu";

  // 根据点击位置决定菜单项
  const menuItems = [];

  if (fileInfo.isDir) {
    // 点击的是目录（空白处或目录项），显示目录操作菜单
    menuItems.push(
      {
        label: "新建文件",
        icon: MENU_ICONS.newFile,
        shortcut: "Ctrl+N",
        action: () => fileManager.createNewFile(),
      },
      {
        label: "新建目录",
        icon: MENU_ICONS.newDir,
        shortcut: "Ctrl+Shift+N",
        action: () => fileManager.createNewDirectory(),
      },
      { type: "divider" },
      {
        label: "刷新",
        icon: MENU_ICONS.refresh,
        shortcut: "F5",
        action: () => fileManager.refresh(),
      },
      { type: "divider" },
      {
        label: "排序方式",
        icon: MENU_ICONS.sort,
        action: () => showSortMenu(fileManager, x, y),
      },
      {
        label: "查看方式",
        icon: MENU_ICONS.view,
        action: () => showViewMenu(fileManager, x, y),
      },
      { type: "divider" },
      {
        label: "属性",
        icon: MENU_ICONS.properties,
        shortcut: "Alt+Enter",
        action: () => showProperties(fileManager, fileInfo.filePath),
      },
      { type: "divider" },
      {
        label: "复制路径",
        icon: MENU_ICONS.path,
        shortcut: "Ctrl+L",
        action: () => copyPath(fileManager, fileInfo.filePath),
      },
      {
        label: "打开终端",
        icon: MENU_ICONS.terminal,
        shortcut: "Ctrl+T",
        action: () => openTerminalInDir(fileManager, fileInfo.filePath),
      },
      { type: "divider" },
      {
        label: "粘贴",
        icon: MENU_ICONS.paste,
        shortcut: "Ctrl+V",
        action: () => fileManager.pasteFile(fileManager.currentPath),
        disabled: !fileManager.fileOperations.clipboard.items.length,
      },
    );
  }

  // 添加文件操作菜单项（如果点击的是文件项）
  if (fileInfo.fileName) {
    menuItems.push(
      {
        label: "打开",
        icon: MENU_ICONS.open,
        shortcut: "Enter",
        action: () => fileManager.openFile(fileInfo.filePath, fileInfo.isDir),
      },
      {
        label: "打开方式",
        icon: MENU_ICONS.openWith,
        action: () => showOpenWithMenu(fileManager, fileInfo.filePath),
      },
      {
        label: "复制",
        icon: MENU_ICONS.copy,
        shortcut: "Ctrl+C",
        action: () => fileManager.copyFile(fileInfo.filePath),
      },
      {
        label: "剪切",
        icon: MENU_ICONS.cut,
        shortcut: "Ctrl+X",
        action: () => fileManager.cutFile(fileInfo.filePath),
      },
      {
        label: "粘贴",
        icon: MENU_ICONS.paste,
        shortcut: "Ctrl+V",
        action: () => fileManager.pasteFile(fileManager.currentPath),
        disabled: !fileManager.fileOperations.clipboard.items.length,
      },
      { type: "divider" },
      {
        label: "重命名",
        icon: MENU_ICONS.rename,
        shortcut: "F2",
        action: () =>
          fileManager.renameFile(fileInfo.filePath, fileInfo.fileName),
      },
      {
        label: "删除",
        icon: MENU_ICONS.delete,
        shortcut: "Delete",
        action: () => fileManager.deleteFile(fileInfo.filePath),
      },
      { type: "divider" },
      {
        label: "属性",
        icon: MENU_ICONS.properties,
        shortcut: "Alt+Enter",
        action: () => showProperties(fileManager, fileInfo.filePath),
      },
      {
        label: "复制路径",
        icon: MENU_ICONS.path,
        shortcut: "Ctrl+L",
        action: () => copyPath(fileManager, fileInfo.filePath),
      },
    );
  }

  // 创建菜单项并添加到菜单
  menuItems.forEach((item) => {
    if (item.type === "divider") {
      const divider = document.createElement("div");
      divider.className = "context-menu-divider";
      menu.appendChild(divider);
    } else {
      const menuItem = document.createElement("div");
      menuItem.className = "context-menu-item";
      if (item.disabled) {
        menuItem.classList.add("disabled");
      }

      // 添加图标（如果有）
      if (item.icon) {
        const iconSpan = document.createElement("span");
        iconSpan.className = "context-menu-icon";
        iconSpan.textContent = item.icon;
        menuItem.appendChild(iconSpan);
      }

      // 添加标签
      const labelSpan = document.createElement("span");
      labelSpan.className = "context-menu-label";
      labelSpan.textContent = item.label;
      menuItem.appendChild(labelSpan);

      // 添加快捷键提示（如果有）
      if (item.shortcut) {
        const shortcutSpan = document.createElement("span");
        shortcutSpan.className = "context-menu-shortcut";
        shortcutSpan.textContent = item.shortcut;
        menuItem.appendChild(shortcutSpan);
      }

      menuItem.addEventListener("click", () => {
        if (!item.disabled) {
          item.action();
          hideContextMenu();
        }
      });
      menu.appendChild(menuItem);
    }
  });

  // 调整位置确保不超出屏幕
  adjustMenuPosition(menu, x, y);

  // 添加菜单到文档
  document.body.appendChild(menu);
}

/**
 * 显示排序方式子菜单
 */
function showSortMenu(fileManager, x, y) {
  // 先关闭主菜单
  const mainMenu = document.querySelector(".context-menu");
  const mainRect = mainMenu ? mainMenu.getBoundingClientRect() : { right: x, top: y };

  const submenu = document.createElement("div");
  submenu.className = "context-menu context-menu-submenu";

  const sortOptions = [
    { label: "按名称", action: () => fileManager.sortBy("name") },
    { label: "按日期", action: () => fileManager.sortBy("date") },
    { label: "按大小", action: () => fileManager.sortBy("size") },
  ];

  sortOptions.forEach((option) => {
    const item = document.createElement("div");
    item.className = "context-menu-item";
    item.textContent = option.label;
    item.addEventListener("click", () => {
      option.action();
      hideContextMenu();
    });
    submenu.appendChild(item);
  });

  // 子菜单位置：主菜单右侧
  let submenuX = mainRect.right + 5;
  let submenuY = mainRect.top;

  document.body.appendChild(submenu);

  // 调整位置确保不超出屏幕
  const subRect = submenu.getBoundingClientRect();
  if (submenuX + subRect.width > window.innerWidth) {
    submenuX = mainRect.left - subRect.width - 5;
  }
  if (submenuY + subRect.height > window.innerHeight) {
    submenuY = Math.max(0, window.innerHeight - subRect.height - 5);
  }
  submenu.remove();

  submenu.style.left = `${submenuX}px`;
  submenu.style.top = `${submenuY}px`;
  document.body.appendChild(submenu);
}

/**
 * 显示查看方式子菜单
 */
function showViewMenu(fileManager, x, y) {
  // 先获取主菜单位置
  const mainMenu = document.querySelector(".context-menu");
  const mainRect = mainMenu ? mainMenu.getBoundingClientRect() : { right: x, top: y };

  const submenu = document.createElement("div");
  submenu.className = "context-menu context-menu-submenu";

  const viewOptions = [
    { label: "列表视图", action: () => fileManager.setViewMode("list") },
    { label: "网格视图", action: () => fileManager.setViewMode("grid") },
    { label: "详细信息", action: () => fileManager.setViewMode("details") },
  ];

  viewOptions.forEach((option) => {
    const item = document.createElement("div");
    item.className = "context-menu-item";
    item.textContent = option.label;
    item.addEventListener("click", () => {
      option.action();
      hideContextMenu();
    });
    submenu.appendChild(item);
  });

  // 子菜单位置：主菜单右侧
  let submenuX = mainRect.right + 5;
  let submenuY = mainRect.top;

  document.body.appendChild(submenu);

  // 调整位置确保不超出屏幕
  const subRect = submenu.getBoundingClientRect();
  if (submenuX + subRect.width > window.innerWidth) {
    submenuX = mainRect.left - subRect.width - 5;
  }
  if (submenuY + subRect.height > window.innerHeight) {
    submenuY = Math.max(0, window.innerHeight - subRect.height - 5);
  }
  submenu.remove();

  submenu.style.left = `${submenuX}px`;
  submenu.style.top = `${submenuY}px`;
  document.body.appendChild(submenu);
}

/**
 * 显示属性对话框
 */
function showProperties(fileManager, path) {
  // 创建属性对话框
  const dialog = document.createElement("div");
  dialog.className = "context-menu-dialog";
  dialog.innerHTML = `
    <div class="dialog-header">
      <span>属性</span>
      <button class="dialog-close">&times;</button>
    </div>
    <div class="dialog-content">
      <p><strong>路径:</strong> ${path}</p>
      <p><strong>类型:</strong> ${path.endsWith("/") ? "目录" : "文件"}</p>
      <p><strong>大小:</strong> -</p>
    </div>
  `;

  // 关闭按钮事件
  dialog.querySelector(".dialog-close").addEventListener("click", () => {
    dialog.remove();
  });

  // 点击外部关闭
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) {
      dialog.remove();
    }
  });

  document.body.appendChild(dialog);
}

/**
 * 打开终端在指定目录
 */
function openTerminalInDir(fileManager, dirPath) {
  // 如果有终端管理器，打开新终端到该目录
  if (fileManager.terminalManager) {
    // 获取当前终端的配置
    const currentTerm = fileManager.terminalManager.terminals.get(
      fileManager.terminalManager.activeTerminalId,
    );

    if (currentTerm) {
      // 在当前终端中执行 cd 命令
      invoke("execute_command", {
        command: `cd "${dirPath}" && pwd`,
      }).catch(console.error);
    }
  }

  fileManager.showNotification(`已切换到目录: ${dirPath}`);
  hideContextMenu();
}

/**
 * 显示"打开方式"子菜单
 */
function showOpenWithMenu(fileManager, filePath) {
  const submenu = document.createElement("div");
  submenu.className = "context-menu context-menu-submenu";

  // 计算子菜单位置（在主菜单右侧）
  const mainMenu = document.querySelector(".context-menu");
  let submenuX, submenuY;

  if (mainMenu) {
    const mainRect = mainMenu.getBoundingClientRect();
    submenuX = mainRect.right + 5;
    submenuY = mainRect.top;
  } else {
    const contentRect = fileManager.content.getBoundingClientRect();
    submenuX = contentRect.right + 5;
    submenuY = contentRect.top;
  }

  const openOptions = [
    { label: "默认方式", action: () => fileManager.openFile(filePath, false) },
    {
      label: "文本编辑器",
      action: () => openWithEditor(fileManager, filePath),
    },
    { label: "终端", action: () => openInTerminal(fileManager, filePath) },
  ];

  openOptions.forEach((option) => {
    const item = document.createElement("div");
    item.className = "context-menu-item";
    item.textContent = option.label;
    item.addEventListener("click", () => {
      option.action();
      hideContextMenu();
    });
    submenu.appendChild(item);
  });

  // 添加到DOM以获取尺寸
  submenu.style.visibility = 'hidden';
  document.body.appendChild(submenu);

  // 边界检测
  const subRect = submenu.getBoundingClientRect();
  if (submenuX + subRect.width > window.innerWidth) {
    const mainMenu = document.querySelector(".context-menu");
    if (mainMenu) {
      submenuX = mainMenu.getBoundingClientRect().left - subRect.width - 5;
    } else {
      submenuX = Math.max(0, window.innerWidth - subRect.width - 5);
    }
  }
  if (submenuY + subRect.height > window.innerHeight) {
    submenuY = Math.max(0, window.innerHeight - subRect.height - 5);
  }

  submenu.style.left = `${submenuX}px`;
  submenu.style.top = `${submenuY}px`;
  submenu.style.visibility = '';
}

/**
 * 用文本编辑器打开文件
 */
function openWithEditor(fileManager, filePath) {
  invoke("open_file", { path: filePath }).catch((error) => {
    console.error("用编辑器打开失败:", error);
    fileManager.showError(`用编辑器打开失败: ${error}`);
  });
}

/**
 * 在终端中打开文件
 */
function openInTerminal(fileManager, filePath) {
  invoke("execute_command", {
    command: `cat "${filePath}"`,
  }).catch(console.error);
}

/**
 * 复制路径到剪贴板
 */
function copyPath(fileManager, path) {
  navigator.clipboard
    .writeText(path)
    .then(() => {
      fileManager.showNotification(`路径已复制: ${path}`);
    })
    .catch((error) => {
      console.error("复制路径失败:", error);
      fileManager.showError(`复制路径失败: ${error}`);
    });
  hideContextMenu();
}

/**
 * 隐藏上下文菜单
 */
function hideContextMenu() {
  const existingMenu = document.querySelector(".context-menu");
  if (existingMenu) {
    existingMenu.remove();
  }

  // 同时移除所有子菜单
  document.querySelectorAll(".context-menu-submenu").forEach((menu) => {
    menu.remove();
  });
}

/**
 * 打开文件或目录
 */
export async function openFile(fileManager, path, isDir) {
  if (isDir) {
    // 如果是目录，导航到该目录
    fileManager.navigateToPath(path);
  } else {
    // 如果是文件，使用系统默认程序打开
    try {
      await invoke("open_file", { path });
    } catch (error) {
      console.error("打开文件失败:", error);
      fileManager.showError(`打开文件失败: ${error}`);
    }
  }
}

/**
 * 复制文件
 */
export function copyFile(fileManager, path) {
  fileManager.fileOperations.copyToClipboard(path);
  fileManager.showNotification("文件已复制到剪贴板");
}

/**
 * 剪切文件
 */
export function cutFile(fileManager, path) {
  fileManager.fileOperations.cutToClipboard(path);
  fileManager.showNotification("文件已剪切到剪贴板");
}

/**
 * 粘贴文件
 */
export async function pasteFile(fileManager, targetPath) {
  const success =
    await fileManager.fileOperations.pasteFromClipboard(targetPath);
  if (success) {
    fileManager.showNotification("文件粘贴成功");
    fileManager.refresh();
  } else {
    fileManager.showNotification("文件粘贴失败", true);
  }
}

/**
 * 重命名文件
 */
export async function renameFile(fileManager, path, oldName) {
  const newName = prompt("请输入新文件名:", oldName);
  if (!newName || newName === oldName) return;

  const success = await fileManager.fileOperations.renameFile(path, newName);
  if (success) {
    fileManager.showNotification("文件重命名成功");
    fileManager.refresh();
  } else {
    fileManager.showNotification("文件重命名失败", true);
  }
}

/**
 * 删除文件
 */
export async function deleteFile(fileManager, path) {
  if (!confirm("确定要删除此文件吗？")) return;

  const success = await fileManager.fileOperations.deleteFile(path);
  if (success) {
    fileManager.showNotification("文件删除成功");
    fileManager.refresh();
  } else {
    fileManager.showNotification("文件删除失败", true);
  }
}

/**
 * 创建新目录
 */
export async function createNewDirectory(fileManager) {
  const dirName = prompt("请输入目录名称:");
  if (!dirName) return;

  const success = await fileManager.fileOperations.createDirectory(
    fileManager.currentPath,
    dirName,
  );
  if (success) {
    fileManager.showNotification("目录创建成功");
    fileManager.refresh();
  } else {
    fileManager.showNotification("目录创建失败", true);
  }
}

/**
 * 创建新文件
 */
export async function createNewFile(fileManager) {
  const fileName = prompt("请输入文件名称:");
  if (!fileName) return;

  const success = await fileManager.fileOperations.createFile(
    fileManager.currentPath,
    fileName,
  );
  if (success) {
    fileManager.showNotification("文件创建成功");
    fileManager.refresh();
  } else {
    fileManager.showNotification("文件创建失败", true);
  }
}

/**
 * 显示通知
 */
export function showNotification(fileManager, message, isError = false) {
  const notification = document.createElement("div");
  notification.className = `notification ${isError ? "error" : "success"}`;
  notification.textContent = message;

  document.body.appendChild(notification);

  // 3秒后自动消失
  setTimeout(() => {
    notification.classList.add("fade-out");
    setTimeout(() => {
      notification.remove();
    }, 300);
  }, 3000);
}
