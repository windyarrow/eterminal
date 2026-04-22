// src-tauri/src/fonts.rs
// 系统字体获取模块

use serde::{Deserialize, Serialize};
use std::process::Command;

/// 字体信息结构体
#[derive(Serialize, Deserialize, Clone)]
pub struct FontInfo {
    pub family: String,
    pub name: String,
}

/// 获取系统已安装字体列表
/// 
/// # 返回值
/// - Ok(Vec<FontInfo>): 成功时返回字体列表
/// - Err(String): 失败时返回错误信息
#[tauri::command]
pub fn get_system_fonts() -> Result<Vec<FontInfo>, String> {
    let output = Command::new("sh")
        .arg("-c")
        .arg("fc-list : family | sort -u")
        .output();

    match output {
        Ok(output) => {
            let stdout = String::from_utf8_lossy(&output.stdout);
            let mut fonts: Vec<FontInfo> = Vec::new();
            
            for line in stdout.lines() {
                let family = line.trim();
                if !family.is_empty() {
                    // 跳过一些特殊字体
                    if !family.starts_with(".") 
                       && !family.contains("Emoji") 
                       && !family.contains("Noto Sans CJK") {
                        fonts.push(FontInfo {
                            family: family.to_string(),
                            name: family.to_string(),
                        });
                    }
                }
            }
            
            // 确保常用编程字体在列表中
            let preferred_fonts = vec![
                "JetBrains Mono",
                "Fira Code", 
                "SF Mono",
                "Cascadia Code",
                "Consolas",
                "Monaco",
                "Menlo",
                "Source Code Pro",
                "Ubuntu Mono",
                "DejaVu Sans Mono",
            ];
            
            // 将首选字体移到前面
            fonts.sort_by(|a, b| {
                let a_preferred = preferred_fonts.contains(&a.family.as_str());
                let b_preferred = preferred_fonts.contains(&b.family.as_str());
                
                match (a_preferred, b_preferred) {
                    (true, false) => std::cmp::Ordering::Less,
                    (false, true) => std::cmp::Ordering::Greater,
                    _ => a.family.cmp(&b.family),
                }
            });
            
            // 限制返回数量，避免列表过长
            fonts.truncate(100);
            
            Ok(fonts)
        }
        Err(e) => Err(format!("获取字体列表失败: {}", e))
    }
}
