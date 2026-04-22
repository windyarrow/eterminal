// src-tauri/src/filesystem.rs
// 文件系统管理器模块 - 提供文件系统信息

use serde::{Deserialize, Serialize};
use sysinfo::Disks;

/// 文件系统信息结构体
#[derive(Serialize, Deserialize, Clone)]
pub struct FileSystemInfo {
    /// 设备名称
    device: String,
    /// 挂载点/目录
    mount_point: String,
    /// 文件系统类型
    fs_type: String,
    /// 总空间 (GB)
    total_gb: f64,
    /// 可用空间 (GB)
    available_gb: f64,
    /// 已用空间 (GB)
    used_gb: f64,
    /// 使用百分比
    usage_percent: f64,
}

/// 获取文件系统列表
/// 
/// 返回所有挂载的文件系统信息
#[tauri::command]
pub fn get_filesystem_list() -> Result<Vec<FileSystemInfo>, String> {
    let disks = Disks::new_with_refreshed_list();
    let mut result: Vec<FileSystemInfo> = Vec::new();
    
    for disk in &disks {
        let total = disk.total_space();
        let available = disk.available_space();
        let used = total.saturating_sub(available);
        
        // 转换为GB (使用浮点数以获得更精确的值)
        let total_gb = total as f64 / (1024.0 * 1024.0 * 1024.0);
        let available_gb = available as f64 / (1024.0 * 1024.0 * 1024.0);
        let used_gb = used as f64 / (1024.0 * 1024.0 * 1024.0);
        
        let usage_percent = if total > 0 {
            (used as f64 / total as f64) * 100.0
        } else {
            0.0
        };
        
        // 获取文件系统类型名称
        let fs_type = disk.file_system().to_string_lossy().to_string();
        let fs_type_str = if fs_type.is_empty() {
            "unknown".to_string()
        } else {
            fs_type
        };
        
        result.push(FileSystemInfo {
            device: disk.name().to_string_lossy().to_string(),
            mount_point: disk.mount_point().to_string_lossy().to_string(),
            fs_type: fs_type_str,
            total_gb,
            available_gb,
            used_gb,
            usage_percent,
        });
    }
    
    // 按挂载点排序
    result.sort_by(|a, b| a.mount_point.cmp(&b.mount_point));
    
    Ok(result)
}
