/**
 * GNOME 风格的 Dash。
 *
 * 形态取自 GNOME 47 的实际设计：
 *   - 竖排窄栏，悬浮在左边缘，深色半透明底
 *   - 图标是**方形容器**，不是圆形、不带文字标签
 *   - 运行中/活动的指示是**左侧一条短白杠**，不是下方圆点
 *   - **没有悬停放大**（那是 macOS 的手感，GNOME 只做背景高亮）
 *
 * 为什么不带文字标签：GNOME 的 Dash 靠图标本身识别应用，悬停才出 tooltip。
 * 带标签会让栏宽从 56px 涨到 90px+，在 1080p 的 NAS 界面上白占空间。
 */

import type { AppDefinition } from "./apps.ts";

interface DockProps {
  apps: AppDefinition[];
  /** 有打开窗口的 appId 集合 */
  running: Set<string>;
  /** 当前活动窗口的 appId，用来高亮 */
  active: string | null;
  onLaunch: (appId: string) => void;
}

export function Dock({ apps, running, active, onLaunch }: DockProps) {
  return (
    <nav className="dock" aria-label="应用">
      {apps.map((app) => {
        const isRunning = running.has(app.id);
        // GNOME 把「运行中」和「活动」分开：运行中画跑马杠，活动项背景更亮
        const className = [
          "dock__item",
          isRunning ? "dock__item--running" : "",
          app.id === active ? "dock__item--active" : "",
        ]
          .filter(Boolean)
          .join(" ");

        return (
          <button
            key={app.id}
            type="button"
            className={className}
            onClick={() => onLaunch(app.id)}
            title={app.name}
            aria-label={app.name}
          >
            <span className="dock__icon">{app.icon}</span>
          </button>
        );
      })}
    </nav>
  );
}
