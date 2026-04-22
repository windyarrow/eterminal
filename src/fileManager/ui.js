/**
 * UI和渲染模块
 */
/**
 * UI和渲染模块
 */
import { joinPath, formatFileSize, getFileType } from "./utils.js"; // 导入所有需要的工具函数

// 其他导入保持不变...

/**
 * 创建文件管理器头部
 */
export function createHeader(fileManager) {
  const header = document.createElement("div");
  header.className = "file-manager-header";

  const navButtons = createNavigationButtons(fileManager);
  const viewButtons = createViewButtons(fileManager);
  const pathInput = createPathInput(fileManager);

  fileManager.pathDisplay = document.createElement("div");
  fileManager.pathDisplay.className = "file-manager-path";
  fileManager.pathDisplay.textContent = fileManager.currentPath;

  fileManager.closeBtn = document.createElement("button");
  fileManager.closeBtn.className = "close-btn";
  fileManager.closeBtn.innerHTML = "&times;";
  fileManager.closeBtn.addEventListener("click", () => fileManager.hide());

  header.appendChild(navButtons);
  header.appendChild(viewButtons);
  header.appendChild(pathInput);
  header.appendChild(fileManager.pathDisplay);
  header.appendChild(fileManager.closeBtn);

  return header;
}

/**
 * 创建导航按钮
 */
function createNavigationButtons(fileManager) {
  const navButtons = document.createElement("div");
  navButtons.className = "nav-buttons";

  const backBtn = createButton("←", "后退", () => fileManager.goBack());
  const forwardBtn = createButton("→", "前进", () => fileManager.goForward());
  const upBtn = createButton("↑", "上级目录", () => fileManager.goUp());
  const refreshBtn = createButton("↻", "刷新", () => fileManager.refresh());

  navButtons.appendChild(backBtn);
  navButtons.appendChild(forwardBtn);
  navButtons.appendChild(upBtn);
  navButtons.appendChild(refreshBtn);

  return navButtons;
}

/**
 * 创建视图切换按钮
 */
function createViewButtons(fileManager) {
 const viewButtons = document.createElement("div");
 viewButtons.className = "view-buttons";

 const listViewBtn = createButton("≣", "列表视图", () =>
 fileManager.setViewMode("list"),
 );
 listViewBtn.className = "view-btn";

 const gridViewBtn = createButton("▦", "网格视图", () =>
 fileManager.setViewMode("grid"),
 );
 gridViewBtn.className = "view-btn active";

 viewButtons.appendChild(listViewBtn);
 viewButtons.appendChild(gridViewBtn);

 return viewButtons;
}

/**
 * 创建路径输入框
 */
function createPathInput(fileManager) {
  const pathInput = document.createElement("input");
  pathInput.className = "path-input";
  pathInput.type = "text";
  pathInput.value = fileManager.currentPath;
  pathInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      fileManager.navigateToPath(pathInput.value);
    }
  });

  return pathInput;
}

/**
 * 创建通用按钮
 */
function createButton(text, title, onClick) {
  const button = document.createElement("button");
  button.className = "nav-btn";
  button.innerHTML = text;
  button.title = title;
  button.addEventListener("click", onClick);
  return button;
}

/**
 * 渲染文件列表（列表视图）
 */
export function renderFileList(fileManager, files) {
  fileManager.content.innerHTML = "";
  fileManager.content.className = "file-manager-content list-view";

  if (!files || files.length === 0) {
    fileManager.content.innerHTML = '<div class="empty-message">目录为空</div>';
    return;
  }

  const table = document.createElement("table");
  table.className = "file-list-table";

  // 表头
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  headerRow.innerHTML = "<th>名称</th><th>大小</th><th>类型</th>";
  thead.appendChild(headerRow);
  table.appendChild(thead);

  // 表体
  const tbody = document.createElement("tbody");

  // 添加上级目录链接（如果不是根目录）
  if (fileManager.currentPath !== "/") {
    const parentRow = createParentDirectoryRow(fileManager);
    tbody.appendChild(parentRow);
  }

  // 添加文件和目录
  files.forEach((file) => {
    const row = createFileRow(fileManager, file);
    tbody.appendChild(row);
  });

  table.appendChild(tbody);
  fileManager.content.appendChild(table);
}

/**
 * 创建上级目录行
 */
function createParentDirectoryRow(fileManager) {
  const row = document.createElement("tr");
  row.className = "file-item directory";

  const nameCell = document.createElement("td");
  nameCell.className = "file-name";

  const iconContainer = document.createElement("span");
  iconContainer.className = "file-icon";
  iconContainer.innerHTML = "📁";

  const textNode = document.createTextNode(" ..");

  nameCell.appendChild(iconContainer);
  nameCell.appendChild(textNode);

  row.appendChild(nameCell);
  row.innerHTML += "<td>-</td><td>目录</td>";

  row.addEventListener("click", () => fileManager.goUp());

  return row;
}

/**
 * 创建文件行
 */
/**
 * 创建文件行
 */
function createFileRow(fileManager, file) {
  const row = document.createElement("tr");
  row.className = `file-item ${file.is_dir ? "directory" : "file"}`;

  const nameCell = document.createElement("td");
  nameCell.className = "file-name";

  const icon = getFileIconSVG(file.name, file.is_dir);
  const iconContainer = document.createElement("span");
  iconContainer.className = "file-icon";
  iconContainer.innerHTML = icon;

  const textNode = document.createTextNode(` ${file.name}`);

  nameCell.appendChild(iconContainer);
  nameCell.appendChild(textNode);

  row.appendChild(nameCell);
  row.innerHTML += `<td>${formatFileSize(file.size)}</td><td>${file.is_dir ? "目录" : getFileType(file.name)}</td>`;

  if (file.is_dir) {
    row.addEventListener("click", () => {
      // 使用工具函数而不是fileManager方法
      const newPath = joinPath(fileManager.currentPath, file.name);
      fileManager.navigateToPath(newPath);
    });
  }

  return row;
}

/**
 * 渲染文件网格（网格视图）
 */
export function renderFileGrid(fileManager, files) {
  fileManager.content.innerHTML = "";
  fileManager.content.className = "file-manager-content grid-view";

  if (!files || files.length === 0) {
    fileManager.content.innerHTML = '<div class="empty-message">目录为空</div>';
    return;
  }

  const grid = document.createElement("div");
  grid.className = "file-grid";

  // 添加上级目录链接（如果不是根目录）
  if (fileManager.currentPath !== "/") {
    const parentItem = createParentDirectoryGridItem(fileManager);
    grid.appendChild(parentItem);
  }

  // 添加文件和目录
  files.forEach((file) => {
    const item = createFileGridItem(fileManager, file);
    grid.appendChild(item);
  });

  fileManager.content.appendChild(grid);
}

/**
 * 创建上级目录网格项
 */
function createParentDirectoryGridItem(fileManager) {
  const item = document.createElement("div");
  item.className = "file-grid-item directory";

  const iconContainer = document.createElement("div");
  iconContainer.className = "file-grid-icon";
  iconContainer.innerHTML = "📁";

  const name = document.createElement("div");
  name.className = "file-grid-name";
  name.textContent = "..";

  item.appendChild(iconContainer);
  item.appendChild(name);

  item.addEventListener("click", () => fileManager.goUp());

  return item;
}

/**
 * 创建文件网格项
 */
/**
 * 创建文件网格项
 */
function createFileGridItem(fileManager, file) {
  const item = document.createElement("div");
  item.className = `file-grid-item ${file.is_dir ? "directory" : "file"}`;

  const iconContainer = document.createElement("div");
  iconContainer.className = "file-grid-icon";
  iconContainer.innerHTML = getFileIconSVG(file.name, file.is_dir);

  const name = document.createElement("div");
  name.className = "file-grid-name";
  name.textContent = file.name;

  item.appendChild(iconContainer);
  item.appendChild(name);

  if (file.is_dir) {
    item.addEventListener("click", () => {
      // 使用工具函数而不是fileManager方法
      const newPath = joinPath(fileManager.currentPath, file.name);
      fileManager.navigateToPath(newPath);
    });
  }

  return item;
}

/**
 * 获取文件图标SVG
 */
function getFileIconSVG(filename, isDir) {
  if (isDir) {
    return `<svg class="file-icon directory-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>`;
  }

  const extension = filename.split(".").pop().toLowerCase();
  const icons = {
    txt: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>`,
    md: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M16 13H8"></path><path d="M16 17H8"></path><path d="M10 9H8"></path></svg>`,
    html: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`,
    css: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l-10 4 3 11 7 3 7-3 3-11-10-4z"></path></svg>`,
    js: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 16v-3a2 2 0 0 0-4 0v3"></path><path d="M20 16v-3a2 2 0 0 0-4 0v3"></path><path d="M8 16v-3a2 2 0 0 0-4 0v3"></path><path d="M4 16v-3a2 2 0 0 0-4 0v3"></path><line x1="12" y1="2" x2="12" y2="22"></line></svg>`,
    json: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18v-6"></path><path d="M9 15l3 3 3-3"></path></svg>`,
    xml: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline></svg>`,
    jpg: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`,
    jpeg: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`,
    png: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`,
    gif: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`,
    svg: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><circle cx="8.5" cy="8.5" r="1.5"></circle><polyline points="21 15 16 10 5 21"></polyline></svg>`,
    pdf: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18v-6"></path><path d="M9 15l3 3 3-3"></path></svg>`,
    zip: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`,
    rar: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`,
    tar: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`,
    gz: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`,
    exe: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>`,
    sh: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M16 13H8"></path><path d="M16 17H8"></path><path d="M10 9H8"></path></svg>`,
    py: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18v-6"></path><path d="M9 15l3 3 3-3"></path></svg>`,
    rs: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18v-6"></path><path d="M9 15l3 3 3-3"></path></svg>`,
    java: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18v-6"></path><path d="M9 15l3 3 3-3"></path></svg>`,
    c: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18v-6"></path><path d="M9 15l3 3 3-3"></path></svg>`,
    cpp: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18v-6"></path><path d="M9 15l3 3 3-3"></path></svg>`,
    h: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18v-6"></path><path d="M9 15l3 3 3-3"></path></svg>`,
    hpp: `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><path d="M12 18v-6"></path><path d="M9 15l3 3 3-3"></path></svg>`,
  };
  return (
    icons[extension] ||
    `<svg class="file-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline><line x1="16" y1="13" x2="8" y2="13"></line><line x1="16" y1="17" x2="8" y2="17"></line><polyline points="10 9 9 9 8 9"></polyline></svg>`
  );
}
