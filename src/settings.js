// src/settings.js
// 设置管理模块 - 持久化存储与应用

import { processList } from './processList.js';

const SETTINGS_KEY = 'eterminal-settings';

const DEFAULT_SETTINGS = {
 fontFamily: "'SF Mono', monospace",
 fontSize: '14',
 uiFont: "'Segoe UI', sans-serif",
 accentColor: '#ffc131',
 refreshInterval: '3000',
 processLimit: '25',
 sysMonitorInterval: '5000',
 fileFontFamily: "'JetBrains Mono', monospace",
 fileFontSize: '13',
};

class SettingsManager {
  constructor() {
    this.settings = { ...DEFAULT_SETTINGS };
    this._sysMonitorTimer = null;
    this._onSysMonitorUpdate = null;
    this.load();
  }

  load() {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        this.settings = { ...DEFAULT_SETTINGS, ...parsed };
      }
    } catch (e) {
      console.warn('Settings load failed:', e);
    }
    return this.settings;
  }

  save() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch (e) {
      console.warn('Settings save failed:', e);
    }
  }

  reset() {
    this.settings = { ...DEFAULT_SETTINGS };
    this.save();
    return this.settings;
  }

  get(key) {
    return this.settings[key];
  }

  set(key, value) {
    this.settings[key] = value;
    this.save();
  }

  getAll() {
    return { ...this.settings };
  }

  apply() {
    // 应用主题色
    document.documentElement.style.setProperty('--primary-color', this.settings.accentColor);

    // 应用界面字体
    document.body.style.fontFamily = this.settings.uiFont;

    // 更新颜色显示值
    const colorValue = document.getElementById('color-value');
    if (colorValue) {
      colorValue.textContent = this.settings.accentColor;
    }

    // 应用终端字体 (通过 CSS 变量)
    document.documentElement.style.setProperty('--terminal-font', this.settings.fontFamily);
    document.documentElement.style.setProperty('--terminal-font-size', `${this.settings.fontSize}px`);

 // 应用刷新间隔和进程数量
 const intervalMs = parseInt(this.settings.refreshInterval, 10) || 3000;
 const limit = parseInt(this.settings.processLimit, 10) || 25;
 processList.updateInterval(intervalMs);
 processList.updateLimit(limit);

 // 应用文件浏览器字体
 document.documentElement.style.setProperty('--file-font-family', this.settings.fileFontFamily);
 document.documentElement.style.setProperty('--file-font-size', `${this.settings.fileFontSize}px`);

 // 应用系统监视刷新间隔
 this._restartSysMonitorTimer();
  }

  // 设置系统监视更新回调
  setSysMonitorCallback(callback) {
    this._onSysMonitorUpdate = callback;
  }

  // 重启系统监视定时器
  _restartSysMonitorTimer() {
    if (this._sysMonitorTimer) {
      clearInterval(this._sysMonitorTimer);
    }
    const intervalMs = parseInt(this.settings.sysMonitorInterval, 10) || 5000;
    this._sysMonitorTimer = setInterval(() => {
      if (this._onSysMonitorUpdate) {
        this._onSysMonitorUpdate();
      }
    }, intervalMs);
  }

  // 立即执行一次系统监视更新
  triggerSysMonitorUpdate() {
    if (this._onSysMonitorUpdate) {
      this._onSysMonitorUpdate();
    }
  }

  applyToTerminal(terminalManager) {
    if (!terminalManager) return;

    const font = this.settings.fontFamily;
    const size = parseInt(this.settings.fontSize, 10) || 14;

    // 更新所有终端实例
    if (terminalManager.terminals) {
      terminalManager.terminals.forEach((info) => {
        if (info && info.term) {
          info.term.options.fontFamily = font;
          info.term.options.fontSize = size;
          // 重新 fit 以适应新字体大小
          if (info.fit) {
            info.fit.fit();
          }
        }
      });
    }
  }

bindUI() {
 // 绑定各个设置项
 const fontSelect = document.getElementById('setting-font-family');
 const fontSizeSelect = document.getElementById('setting-font-size');
 const uiFontSelect = document.getElementById('setting-ui-font');
 const colorInput = document.getElementById('setting-accent-color');
 const intervalSelect = document.getElementById('setting-refresh-interval');
 const limitSelect = document.getElementById('setting-process-limit');
 const sysIntervalSelect = document.getElementById('setting-sys-monitor-interval');
 const colorValue = document.getElementById('color-value');
 const fileFontSelect = document.getElementById('setting-file-font-family');
 const fileFontSizeSelect = document.getElementById('setting-file-font-size');

 // 从存储加载值到 UI
 if (fontSelect) fontSelect.value = this.settings.fontFamily;
 if (fontSizeSelect) fontSizeSelect.value = this.settings.fontSize;
 if (uiFontSelect) uiFontSelect.value = this.settings.uiFont;
 if (colorInput) colorInput.value = this.settings.accentColor;
 if (intervalSelect) intervalSelect.value = this.settings.refreshInterval;
 if (limitSelect) limitSelect.value = this.settings.processLimit;
 if (sysIntervalSelect) sysIntervalSelect.value = this.settings.sysMonitorInterval;
 if (colorValue) colorValue.textContent = this.settings.accentColor;
 if (fileFontSelect) fileFontSelect.value = this.settings.fileFontFamily;
 if (fileFontSizeSelect) fileFontSizeSelect.value = this.settings.fileFontSize;

 // 实时更新（但不立即应用，等保存时才应用）
 if (colorInput && colorValue) {
 colorInput.addEventListener('input', (e) => {
 colorValue.textContent = e.target.value;
 });
 }
}

 // 从 UI 读取所有设置值并保存
 collectFromUI() {
 const fontSelect = document.getElementById('setting-font-family');
 const fontSizeSelect = document.getElementById('setting-font-size');
 const uiFontSelect = document.getElementById('setting-ui-font');
 const colorInput = document.getElementById('setting-accent-color');
 const intervalSelect = document.getElementById('setting-refresh-interval');
 const limitSelect = document.getElementById('setting-process-limit');
 const sysIntervalSelect = document.getElementById('setting-sys-monitor-interval');
 const fileFontSelect = document.getElementById('setting-file-font-family');
 const fileFontSizeSelect = document.getElementById('setting-file-font-size');

 if (fontSelect) this.settings.fontFamily = fontSelect.value;
 if (fontSizeSelect) this.settings.fontSize = fontSizeSelect.value;
 if (uiFontSelect) this.settings.uiFont = uiFontSelect.value;
 if (colorInput) this.settings.accentColor = colorInput.value;
 if (intervalSelect) this.settings.refreshInterval = intervalSelect.value;
 if (limitSelect) this.settings.processLimit = limitSelect.value;
 if (sysIntervalSelect) this.settings.sysMonitorInterval = sysIntervalSelect.value;
 if (fileFontSelect) this.settings.fileFontFamily = fileFontSelect.value;
 if (fileFontSizeSelect) this.settings.fileFontSize = fileFontSizeSelect.value;

 this.save();
 }

  // 保存并应用所有设置
  saveAndApply(terminalManager) {
    this.collectFromUI();
    this.apply();
    if (terminalManager) {
      this.applyToTerminal(terminalManager);
    }
  }
}

export const settings = new SettingsManager();
