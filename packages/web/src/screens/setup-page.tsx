/**
 * 初始化页面。
 *
 * 这是系统第一次启动时用户唯一能看到的东西。初始化没完成之前不该露出
 * 桌面——**没有 Dock、没有任务栏、没有桌面图标、没有任何绕过入口**。
 *
 * ── 形态 ──
 *
 * 桌面壁纸 + 一个居中的窗口：
 *
 *   - 壁纸和桌面用的是**同一份** .desktop__wallpaper，登录后背景不变，
 *     只多了 Dock 和图标，观感是连续的。
 *   - 窗口复用 .win 的视觉，和进桌面后开的窗口是同一套语言。
 *   - **没有关闭、最小化、最大化**。这一页不可取消——初始化不做完就没有
 *     可用系统，留一个点了会坏的按钮比不给更糟。
 *   - **可以拖动**。原因见下面 POSITION 那段注释。
 *   - **不可缩放**。内容是单列表单，撑大只会让留白变大。
 *
 * ── POSITION ──
 *
 * 窗口位置由用户拖动决定，**但尺寸和位置都锁在「内容占多少就多少」**：
 * 窗口高度由内容自然撑开，不设固定值。因为表单的错误提示只在出错时出现，
 * 固定高度会让它溢出窗口。
 *
 * 拖动虽然只有一个窗口、看起来没意义，但它解决了一个真问题：窗口居中时
 * 用户看不到窗口后面的壁纸（尤其是窄屏），而桌面感的建立恰恰靠"能看见
 * 后面的东西"。能拖走一下，用户就知道这是真实桌面而不是一张图。
 */

import { useEffect, useRef, useState } from "react";
import { ErrorCode } from "@reinas/shared";
import { api, errorCodeOf, errorMessageOf, unwrap } from "~/packages/web/src/api.ts";
import { useWindowDrag } from "~/packages/web/src/desktop/use-window-gestures.ts";
import { AccountForm } from "./account-form.tsx";

interface SetupPageProps {
  /** 初始化完成后回调，外层据此切到桌面 */
  onFinished: () => void;
}

/** 窗口最大宽度。窄屏时 CSS 会压窄，这里只用于计算居中位置和拖拽边界。 */
const PREFERRED_WIDTH = 500;

/** 读视口尺寸。SSR 时给个合理的兜底。 */
function readViewport(): { width: number; height: number } {
  if (typeof window === "undefined") {
    return { width: 1440, height: 900 };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

export function SetupPage(props: SetupPageProps) {
  // 账号已建好、正在写标记的过程中要禁用表单，避免重复提交
  const [finishing, setFinishing] = useState(false);

  // 窗口位置。初始为 null = 居中；拖动之后才有值。
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const winRef = useRef<HTMLDivElement>(null);

  // 视口尺寸。用 state + resize 监听，而不是初始化时读一次 window ——
  // 那样窄屏/窗口缩放后位置会算错（读了旧值，窗口溢出右边）。
  const [stage, setStage] = useState(readViewport);
  useEffect(() => {
    const onResize = () => setStage(readViewport());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // 实际宽度：窄屏取视口减两倍边距，否则用首选宽度。
  // ⚠️ 必须和 CSS 的 max-width 一致，否则居中位置会算偏、窗口溢出右边。
  const width = Math.min(PREFERRED_WIDTH, stage.width - 32);
  const height = 460;

  // 初始矩形：居中。拖动 hook 需要一个确定的起点。
  const startRect = pos
    ? { x: pos.x, y: pos.y, width, height }
    : {
        x: Math.round((stage.width - width) / 2),
        y: Math.round((stage.height - height) / 2),
        width,
        height,
      };

  const drag = useWindowDrag(startRect, (rect) => setPos({ x: rect.x, y: rect.y }), stage);

  const rect = drag.active || pos ? drag.rect : startRect;

  return (
    <div
      className="screen screen--setup"
      // 桌面禁用系统右键菜单。初始化页也属于"系统界面"，弹出浏览器的
      // 「另存为 / 检查元素」会破坏沉浸感。
      onContextMenu={(event) => event.preventDefault()}
    >
      {/* 壁纸层：和桌面是同一份样式，进桌面时背景不跳变 */}
      <div className="desktop__wallpaper" aria-hidden="true" />

      <div
        ref={winRef}
        className="win setup-win"
        role="main"
        aria-label="初始设置"
        style={{
          left: `${rect.x}px`,
          top: `${rect.y}px`,
        }}
      >
        {/* 标题栏承担拖拽。没有右侧按钮，所以整条都能抓。 */}
        <header className="win__bar" {...drag.handlers} style={{ cursor: "grab" }}>
          <span className="win__title">初始设置</span>
        </header>

        <div className="win__body setup-win__body">
          <h1 className="setup-win__title">创建管理员账号</h1>

          <AccountForm
            disabled={finishing}
            onCreated={async (username) => {
              setFinishing(true);
              const result = await finishSetup(username, props.onFinished);
              if (!result.ok) {
                setFinishing(false);
              }
              return result;
            }}
            onAlreadyInitialized={props.onFinished}
          />
        </div>
      </div>
    </div>
  );
}

/**
 * 写 setup.json 完成初始化。
 *
 * 失败时返回可读原因交给表单显示——此时用户已经建出来了，再次提交只会
 * 拿到"已存在"。所以错误信息要说清楚"账号已建好、只是标记没写上"，
 * 让用户知道该做什么。
 */
async function finishSetup(
  username: string,
  onFinished: () => void,
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    await unwrap(api.api.v1.setup.complete.post({ username }));
    onFinished();
    return { ok: true };
  } catch (err) {
    // 409 说明别处已经完成了初始化，直接进桌面
    if (errorCodeOf(err) === ErrorCode.CFG_ALREADY_INITIALIZED) {
      onFinished();
      return { ok: true };
    }
    return {
      ok: false,
      message: `账号已创建，但初始化标记写入失败：${errorMessageOf(err)}`,
    };
  }
}
