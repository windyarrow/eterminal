/**
 * 事件处理模块
 */

/**
 * 设置键盘事件监听
 */
export function setupKeyboardListeners(fileManager) {
  // 注意：F11 全屏功能已移至 index.html 统一处理
  // 此处只处理其他键盘快捷键（如有需要）

  // 终端区域其他快捷键监听（如果有）
  const terminalContainer = document.getElementById("xterm-container");
  if (terminalContainer) {
    terminalContainer.addEventListener(
      "keydown",
      (event) => {
        // 可以在这里添加其他快捷键
      },
      { capture: true },
    );
  }
}
