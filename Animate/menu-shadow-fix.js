// Shadow DOM 内部注入的样式（仅作用于菜单内部元素）


// 向单个菜单容器注入样式
// function injectStyleToMenu(menuContainer) {
//   const shadowRoot = menuContainer.shadowRoot;
//   if (!shadowRoot) return; // 跳过非 Shadow DOM 的菜单
//   if (shadowRoot.querySelector('#custom-menu-inner-style')) return; // 防重复注入

//   const styleEl = document.createElement('style');
//   styleEl.id = 'custom-menu-inner-style';
//   styleEl.textContent = MENU_INNER_STYLES;
//   shadowRoot.appendChild(styleEl);
// }

// // 初始化：处理页面已存在的菜单
// document.querySelectorAll('.shadow-root-host').forEach(injectStyleToMenu);



// ============== 模块垫片（必须在文件最前面，且本文件在 imports 里排第一） ==============
// custom-ui-style 会把所有 import 直接串进同一个 ES module。后面那个
// vscode-animations/updateHandler.js 是 CommonJS 脚本，结尾会执行 module.exports = ...，
// 在 ES module 里 module 未定义 → 抛 ReferenceError → 整段模块中断，本文件的注入逻辑也不会跑。
// 这里补一个最小垫片，让后续脚本不炸（顺带修复它自己的初始化）。
// try {
//     if (typeof globalThis.module === "undefined") {
//         globalThis.module = { exports: {} }
//     }
//     if (typeof globalThis.exports === "undefined") {
//         globalThis.exports = globalThis.module.exports
//     }
// } catch (_) { /* 忽略 */ }

// ============== 核心注入函数 ==============
(() => {
    "use strict"

    // ========== Shadow 内部自定义样式 ==========
    const MENU_INNER_STYLES = `
/* 外层 CSS 匹配不到 Shadow Root 内部，这里必须自带完整的规则副本，
   keyframes 也不例外；两套副本（teriri-animate.css / 这里）改动要同步 */
@keyframes fileSelectedhandRightInAnimate {
    0% {
        opacity: 0;
        transform: translateX(.45em);
    }

    40% {
        opacity: 1;
        transform: translateX(.02em);
    }

    100% {
        opacity: 1;
        transform: translateX(0);
    }
}
/* 菜单专用入场（B 方案）：首帧就全亮，只保留 .45em→0 的位移，时长 110ms。
   共用那份 fileSelectedhandRightInAnimate（0.3s、40% 才全亮）留给文件树 / 快捷输入 / 搜索，互不影响。 */
@keyframes menuHandInAnimate {
    0% {
        opacity: 1;
        transform: translateX(.45em);
    }

    100% {
        opacity: 1;
        transform: none;
    }
}

/* 一级菜单容器：纯色背景（毛玻璃层已移除）。
   1.148 的 modern-ui-frosted-glass 会把 --vscode-menu-background 设成 transparent，
   再用 ::before + backdrop-filter 画毛玻璃；所以这里改读纯色变量，并关掉那层 */
.monaco-menu-container:not(.monaco-submenu) {
    background-color: var(--modern-ui-solid-menu-background, var(--vscode-menu-background, #252526)) !important;

    /* 玻璃层去掉后补一层投影，保证菜单和编辑器/侧栏能区分开 */
    box-shadow: 0 8px 24px rgb(0 0 0 / .4) !important;

    /* 关掉 1.148 自带的毛玻璃层 */
    &::before {
        backdrop-filter: none !important;
        background-color: transparent !important;
    }

    &>.monaco-scrollable-element {
        overflow: visible !important;
        background-color: transparent !important;
    }

    /* 内容层保持透明，露出容器自身的纯色背景 */
    .monaco-menu {
        background-color: transparent !important;
    }
}

/* 二级（及更深）菜单：同样纯色，去掉毛玻璃层 */
.monaco-menu-container.monaco-submenu,
.monaco-submenu.menubar-menu-items-holder {
    background-color: var(--modern-ui-solid-menu-background, var(--vscode-menu-background, #252526)) !important;
    box-shadow: 0 8px 24px rgb(0 0 0 / .4) !important;

    &::before {
        backdrop-filter: none !important;
        background-color: transparent !important;
    }

    &>.monaco-scrollable-element {
        background-color: transparent !important;
        overflow: visible !important;
    }
}

/* 菜单项装饰（对每一级菜单生效）
   注意：子菜单的 DOM 是嵌套在父级 li.action-item 里面的，所以这里必须走子选择器
   （li > a > span）。用后代选择器的话，父项的 .focused / :hover 会把整条子菜单
   的箭头一次性全部点亮 */
.monaco-menu-container {
    .monaco-action-bar .action-item {
        & > a span.keybinding {
            padding: 0 2em 0 0;
        }

        & > a .action-label::after {
            content: "👈";
            margin-left: 1em;
            display: inline-block;
            flex-shrink: 0;
            font-family: "Apple Color Emoji", "Segoe UI Emoji", sans-serif;
            opacity: 0;
            visibility: hidden;
            transform: translateX(.45em);
            transition: opacity 55ms linear, transform 55ms linear, visibility 0s;
            pointer-events: none;
        }

        /* 点亮条件：只有鼠标或键盘焦点真正落在这一项上时才亮 */
        &:is(:hover, .focused, .active, :focus-within) > a .action-label::after {
            opacity: 1;
            visibility: visible;
            transform: none;
            animation: menuHandInAnimate 90ms ease-out;
        }
    }
}
`

    // ========== 核心注入函数 ==========
    function injectStyleToShadow(hostElement) {
        try {
            const shadowRoot = hostElement.shadowRoot
            if (!shadowRoot) return false

            if (shadowRoot.querySelector('#custom-menu-inner-style')) return true

            const styleEl = document.createElement('style')
            styleEl.id = 'custom-menu-inner-style'
            styleEl.textContent = MENU_INNER_STYLES
            shadowRoot.appendChild(styleEl)
            return true
        } catch (err) {
            console.error('注入失败：', err)
            return false
        }
    }

    // ========== 全量扫描所有菜单并注入 ==========
    function scanAllMenus() {
        const hosts = document.querySelectorAll('.shadow-root-host')
        if (hosts.length === 0) return

        hosts.forEach((host) => {
            if (injectStyleToShadow(host)) return
            // 三级重试，覆盖所有异步挂载时机
            queueMicrotask(() => injectStyleToShadow(host))
            setTimeout(() => injectStyleToShadow(host), 50)
            setTimeout(() => injectStyleToShadow(host), 200)
        })
    }

    // ========== 初始化监听 ==========
    function initObserver() {
        // 初始化先扫一次
        scanAllMenus()

        // DOM 变化很频繁（编辑器渲染、动画帧等），用节流把扫描合并到每 120ms 最多一次
        let scanTimer = 0
        function scheduleScan() {
            if (scanTimer) return
            scanTimer = setTimeout(() => {
                scanTimer = 0
                scanAllMenus()
            }, 120)
        }

        // 1. 全局 DOM 监听：同时监听节点增删 + 样式属性变化
        const globalObserver = new MutationObserver(scheduleScan)

        globalObserver.observe(document.body, {
            childList: true,
            subtree: true,
            attributes: true,
            attributeFilter: ['style', 'class'] // 只监听影响菜单显隐的属性，降低性能开销
        })

        // 2. 右键事件监听：使用捕获阶段，在事件被 Monaco 拦截前触发
        document.addEventListener('contextmenu', () => {
            // 菜单宿主通常在本事件之后才挂载，交给 MutationObserver 兜底；
            // 这里补两次定时扫描，覆盖 Shadow Root 晚于宿主创建的情况
            setTimeout(scanAllMenus, 60)
            setTimeout(scanAllMenus, 250)
        }, true) // 关键：第三个参数 true = 捕获阶段触发

        // 3. 兜底：专门监听所有上下文菜单容器的显隐变化
        document.querySelectorAll('.context-view').forEach((view) => {
            globalObserver.observe(view, {
                attributes: true,
                attributeFilter: ['style']
            })
        })
    }

    // 直接执行初始化
    try {
        initObserver()
    } catch (err) {
        console.error('菜单样式初始化失败：', err)
    }

})()
