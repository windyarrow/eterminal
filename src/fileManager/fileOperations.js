/**
 * 文件操作模块 - 提供文件复制、移动、删除等操作功能
 *
 * 主要功能：
 * 1. 复制文件/目录
 * 2. 移动文件/目录
 * 3. 删除文件/目录
 * 4. 重命名文件/目录
 * 5. 创建新文件/目录
 */

import { invoke } from "@tauri-apps/api/core";

/**
 * 文件操作类
 */
class FileOperations {
  constructor() {
    this.clipboard = {
      items: [],
      operation: null, // 'copy' 或 'cut'
    };
  }

  /**
   * 复制文件/目录
   * @param {string} sourcePath - 源路径
   * @param {string} targetPath - 目标路径
   * @returns {Promise<boolean>} 是否成功
   */
  async copyFile(sourcePath, targetPath) {
    try {
      await invoke("copy_file", { source: sourcePath, target: targetPath });
      return true;
    } catch (error) {
      console.error("复制文件失败:", error);
      return false;
    }
  }

  /**
   * 移动文件/目录
   * @param {string} sourcePath - 源路径
   * @param {string} targetPath - 目标路径
   * @returns {Promise<boolean>} 是否成功
   */
  async moveFile(sourcePath, targetPath) {
    try {
      await invoke("move_file", { source: sourcePath, target: targetPath });
      return true;
    } catch (error) {
      console.error("移动文件失败:", error);
      return false;
    }
  }

  /**
   * 删除文件/目录
   * @param {string} path - 文件/目录路径
   * @returns {Promise<boolean>} 是否成功
   */
  async deleteFile(path) {
    try {
      await invoke("delete_file", { path });
      return true;
    } catch (error) {
      console.error("删除文件失败:", error);
      return false;
    }
  }

  /**
   * 重命名文件/目录
   * @param {string} oldPath - 旧路径
   * @param {string} newName - 新名称
   * @returns {Promise<boolean>} 是否成功
   */
  async renameFile(oldPath, newName) {
    try {
      await invoke("rename_file", { path: oldPath, newName });
      return true;
    } catch (error) {
      console.error("重命名文件失败:", error);
      return false;
    }
  }

  /**
   * 创建新目录
   * @param {string} parentPath - 父目录路径
   * @param {string} dirName - 目录名称
   * @returns {Promise<boolean>} 是否成功
   */
  async createDirectory(parentPath, dirName) {
    try {
      const newPath = this.joinPath(parentPath, dirName);
      await invoke("create_directory", { path: newPath });
      return true;
    } catch (error) {
      console.error("创建目录失败:", error);
      return false;
    }
  }

  /**
   * 创建新文件
   * @param {string} parentPath - 父目录路径
   * @param {string} fileName - 文件名称
   * @returns {Promise<boolean>} 是否成功
   */
  async createFile(parentPath, fileName) {
    try {
      const newPath = this.joinPath(parentPath, fileName);
      await invoke("create_file", { path: newPath });
      return true;
    } catch (error) {
      console.error("创建文件失败:", error);
      return false;
    }
  }

  /**
   * 将文件添加到剪贴板（复制）
   * @param {string} path - 文件路径
   */
  copyToClipboard(path) {
    this.clipboard.items = [path];
    this.clipboard.operation = "copy";
  }

  /**
   * 将文件添加到剪贴板（剪切）
   * @param {string} path - 文件路径
   */
  cutToClipboard(path) {
    this.clipboard.items = [path];
    this.clipboard.operation = "cut";
  }

  /**
   * 从剪贴板粘贴文件
   * @param {string} targetPath - 目标目录路径
   * @returns {Promise<boolean>} 是否成功
   */
  async pasteFromClipboard(targetPath) {
    if (this.clipboard.items.length === 0) {
      return false;
    }

    const sourcePath = this.clipboard.items[0];
    const operation = this.clipboard.operation;

    if (operation === "copy") {
      return await this.copyFile(sourcePath, targetPath);
    } else if (operation === "cut") {
      return await this.moveFile(sourcePath, targetPath);
    }

    return false;
  }

  /**
   * 清空剪贴板
   */
  clearClipboard() {
    this.clipboard.items = [];
    this.clipboard.operation = null;
  }

  /**
   * 拼接路径
   * @param {string} basePath - 基础路径
   * @param {string} relativePath - 相对路径
   * @returns {string} 拼接后的路径
   */
  joinPath(basePath, relativePath) {
    if (!basePath.endsWith("/")) {
      basePath += "/";
    }
    return basePath + relativePath;
  }
}

// 创建并导出文件操作实例
export const fileOperations = new FileOperations();
