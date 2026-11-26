import { vi } from 'vitest'

// jsdom 不计算布局，Select 挂载时仍需要 ResizeObserver
vi.stubGlobal(
	'ResizeObserver',
	class {
		observe() {}
		unobserve() {}
		disconnect() {}
	}
)

// jsdom 没有 matchMedia，antd 的响应式逻辑依赖它
window.matchMedia ??= query =>
	({
		matches: false,
		media: query,
		onchange: null,
		addListener: () => {},
		removeListener: () => {},
		addEventListener: () => {},
		removeEventListener: () => {},
		dispatchEvent: () => false
	}) as MediaQueryList
