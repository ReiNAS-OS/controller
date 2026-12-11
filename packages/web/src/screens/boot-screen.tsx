/**
 * 启动画面。
 *
 * 状态还没确定时显示它。**不能直接返回 null**：浏览器白屏会被当成页面
 * 挂了，而且用户看不出是在加载还是出错。
 *
 * 但也不能一上来就把「正在启动…」画出来。本地后端答一次只要 10~40ms，
 * 这个组件本来只活一帧——**一帧的字比不显示更像「闪了一下」**，这正是
 * 刷新时老看到「正在启动」的原因：它不是停在那儿，是它根本没该出现。
 *
 * 所以前 150ms 只铺壁纸（和桌面是同一个 --wallpaper，看不出发生了什么），
 * 超过 150ms 才认为真的在等，这时候才把字淡进来。慢到需要解释的时候
 * 才有解释。
 */

import { useEffect, useState } from "react";

/**
 * 多久之后才认为「在等」。
 *
 * 150ms 是「立刻」和「在等」的分界线——Nielsen 的 0.1s 阈值往上留了点
 * 余量。低于这个数用户感知不到延迟，弹字只会制造焦虑。
 */
const HINT_DELAY_MS = 150;

export function BootScreen() {
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setWaiting(true), HINT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, []);

  return (
    <div className="screen screen--boot">
      {waiting ? (
        <>
          <div className="screen__mark">ReiNAS</div>
          <div className="screen__pulse" aria-hidden="true" />
          <p className="screen__hint">正在启动…</p>
        </>
      ) : null}
    </div>
  );
}
