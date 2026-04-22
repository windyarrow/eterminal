// src-tauri/src/processes.rs
// 进程列表相关命令

use serde::{Deserialize, Serialize};
use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ProcessItem {
    pub pid: u32,
    pub name: String,
    pub cpu: f32,
    pub memory_mb: u64,
    pub user: String,
    pub state: String,
    pub cmd: String,
}

/// 获取进程列表（按 CPU 降序）
///
/// 说明：sysinfo 的进程 CPU 使用率需要两次刷新之间有时间间隔才能得到有效值。
#[tauri::command]
pub fn get_process_list(limit: Option<usize>) -> Result<Vec<ProcessItem>, String> {
    let limit = limit.unwrap_or(25).clamp(1, 200);

    let mut sys = System::new();

    // 避免 linux 下 task 刷新带来的额外开销：without_tasks()
    let refresh_kind = ProcessRefreshKind::everything().without_tasks();

    // 第一次刷新用于"采样基线"
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, refresh_kind);

    // 小睡一会儿让 CPU 统计有时间累积
    std::thread::sleep(std::time::Duration::from_millis(180));

    // 第二次刷新得到 CPU usage
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, refresh_kind);

    let mut items: Vec<ProcessItem> = sys
        .processes()
        .iter()
        .map(|(pid, p)| {
            let user = p.user_id().map(|uid| format!("{:?}", uid)).unwrap_or_else(|| "-".to_string());
            let cmd = p.cmd().iter().map(|s| s.to_string_lossy()).collect::<Vec<_>>().join(" ");
            ProcessItem {
                pid: pid.as_u32(),
                name: p.name().to_string_lossy().into_owned(),
                cpu: p.cpu_usage(),
                memory_mb: p.memory() / (1024 * 1024),
                user,
                state: format!("{:?}", p.status()).to_lowercase(),
                cmd,
            }
        })
        .collect();

    items.sort_by(|a, b| {
        b.cpu
            .partial_cmp(&a.cpu)
            .unwrap_or(std::cmp::Ordering::Equal)
            .then_with(|| b.memory_mb.cmp(&a.memory_mb))
            .then_with(|| a.pid.cmp(&b.pid))
    });

    items.truncate(limit);
    Ok(items)
}

/// 结束进程
#[tauri::command]
pub fn kill_process(pid: u32) -> Result<(), String> {
    let mut sys = System::new();
    sys.refresh_processes_specifics(ProcessesToUpdate::All, true, ProcessRefreshKind::everything());

    let target_pid = Pid::from_u32(pid);

    match sys.processes().get(&target_pid) {
        Some(process) => {
            if process.kill() {
                Ok(())
            } else {
                Err(format!("无法结束进程 {}", pid))
            }
        }
        None => Err(format!("进程 {} 不存在", pid)),
    }
}
