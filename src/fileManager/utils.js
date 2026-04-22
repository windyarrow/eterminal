/**
 * 工具函数模块
 */

/**
 * 规范化路径
 */
export function normalizePath(path) {
  // 处理~符号
  if (path.startsWith("~")) {
    return path.replace("~", "/home"); // 简化处理，实际应该获取实际家目录
  }

  // 确保路径以/开头
  if (!path.startsWith("/")) {
    path = "/" + path;
  }

  // 移除多余的斜杠
  path = path.replace(/\/+/g, "/");

  return path;
}

/**
 * 拼接路径
 */
export function joinPath(basePath, relativePath) {
  // 处理相对路径的特殊情况
  if (relativePath === "..") {
    // 上级目录
    const parts = basePath.split("/");
    parts.pop();
    return parts.join("/") || "/";
  } else if (relativePath === ".") {
    // 当前目录
    return basePath;
  }

  // 拼接路径
  let result = basePath;
  if (!result.endsWith("/")) {
    result += "/";
  }
  result += relativePath;

  // 规范化路径
  return normalizePath(result);
}

/**
 * 格式化文件大小
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

/**
 * 获取文件类型
 */
export function getFileType(filename) {
  const extension = filename.split(".").pop().toLowerCase();
  const types = {
    txt: "文本文件",
    md: "Markdown文件",
    html: "HTML文件",
    css: "CSS文件",
    js: "JavaScript文件",
    json: "JSON文件",
    xml: "XML文件",
    jpg: "图片",
    jpeg: "图片",
    png: "图片",
    gif: "图片",
    svg: "SVG图片",
    pdf: "PDF文件",
    zip: "压缩文件",
    rar: "压缩文件",
    tar: "压缩文件",
    gz: "压缩文件",
    exe: "可执行文件",
    sh: "脚本文件",
    py: "Python脚本",
    rs: "Rust源文件",
    java: "Java源文件",
    c: "C源文件",
    cpp: "C++源文件",
    h: "C头文件",
    hpp: "C++头文件",
  };
  return types[extension] || "未知类型";
}
