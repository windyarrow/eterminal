use std::fs;
use std::path::Path;

/**
 * 复制文件或目录
 */
#[tauri::command]
pub fn copy_file(source: String, target: String) -> Result<(), String> {
    // 如果目标是目录，则将源文件/目录复制到目标目录中
    let target_path = if Path::new(&target).is_dir() {
        let source_name = Path::new(&source)
            .file_name()
            .ok_or("无法获取源文件名")?
            .to_str()
            .ok_or("无法转换文件名")?;
        
        format!("{}/{}", target, source_name)
    } else {
        target
    };

    // 如果源是目录，递归复制
    if Path::new(&source).is_dir() {
        copy_dir_recursive(&source, &target_path)?;
    } else {
        // 复制文件
        fs::copy(&source, &target_path)
            .map_err(|e| format!("复制文件失败: {}", e))?;
    }

    Ok(())
}

/**
 * 递归复制目录
 */
fn copy_dir_recursive(source: &str, target: &str) -> Result<(), String> {
    // 创建目标目录
    fs::create_dir_all(target)
        .map_err(|e| format!("创建目录失败: {}", e))?;

    // 遍历源目录
    for entry in fs::read_dir(source)
        .map_err(|e| format!("读取目录失败: {}", e))?
    {
        let entry = entry.map_err(|e| format!("读取目录项失败: {}", e))?;
        let file_type = entry.file_type().map_err(|e| format!("获取文件类型失败: {}", e))?;
        let source_path = entry.path();
        let target_path = Path::new(target).join(entry.file_name());

        if file_type.is_dir() {
            // 递归复制子目录
            let source_str = source_path.to_str().ok_or("无法转换路径")?;
            let target_str = target_path.to_str().ok_or("无法转换路径")?;
            copy_dir_recursive(source_str, target_str)?;
        } else {
            // 复制文件
            fs::copy(&source_path, &target_path)
                .map_err(|e| format!("复制文件失败: {}", e))?;
        }
    }

    Ok(())
}

/**
 * 移动文件或目录
 */
#[tauri::command]
pub fn move_file(source: String, target: String) -> Result<(), String> {
    // 如果目标是目录，则将源文件/目录移动到目标目录中
    let target_path = if Path::new(&target).is_dir() {
        let source_name = Path::new(&source)
            .file_name()
            .ok_or("无法获取源文件名")?
            .to_str()
            .ok_or("无法转换文件名")?;
        
        format!("{}/{}", target, source_name)
    } else {
        target
    };

    // 移动文件或目录
    fs::rename(&source, &target_path)
        .map_err(|e| format!("移动文件失败: {}", e))?;

    Ok(())
}

/**
 * 删除文件或目录
 */
#[tauri::command]
pub fn delete_file(path: String) -> Result<(), String> {
    if Path::new(&path).is_dir() {
        // 删除目录及其内容
        fs::remove_dir_all(&path)
            .map_err(|e| format!("删除目录失败: {}", e))?;
    } else {
        // 删除文件
        fs::remove_file(&path)
            .map_err(|e| format!("删除文件失败: {}", e))?;
    }

    Ok(())
}

/**
 * 重命名文件或目录
 */
#[tauri::command]
pub fn rename_file(path: String, new_name: String) -> Result<(), String> {
    let parent = Path::new(&path)
        .parent()
        .ok_or("无法获取父目录")?;
    
    let new_path = parent.join(&new_name);
    
    fs::rename(&path, &new_path)
        .map_err(|e| format!("重命名失败: {}", e))?;

    Ok(())
}

/**
 * 创建新目录
 */
#[tauri::command]
pub fn create_directory(path: String) -> Result<(), String> {
    fs::create_dir_all(&path)
        .map_err(|e| format!("创建目录失败: {}", e))?;

    Ok(())
}

/**
 * 创建新文件
 */
#[tauri::command]
pub fn create_file(path: String) -> Result<(), String> {
    fs::File::create(&path)
        .map_err(|e| format!("创建文件失败: {}", e))?;

    Ok(())
}
/**
 * 使用系统默认程序打开文件
 */
#[tauri::command]
pub fn open_file(path: String) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        Command::new("cmd")
            .args(["/C", "start", "", &path])
            .spawn()
            .map_err(|e| format!("打开文件失败: {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        use std::process::Command;
        Command::new("open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("打开文件失败: {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        use std::process::Command;
        Command::new("xdg-open")
            .arg(&path)
            .spawn()
            .map_err(|e| format!("打开文件失败: {}", e))?;
    }

    Ok(())
}
