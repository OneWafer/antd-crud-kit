import type { UseCrudOptions } from '../useCrud'

export interface Account {
	id: number
	name: string
	email: string
}
export interface AccountFilter {
	name: string
}
export interface AccountValues {
	name: string
	email: string
}
export interface AccountDetail extends Account {
	description: string
}

function pause(signal: AbortSignal) {
	return new Promise<void>((resolve, reject) => {
		if (signal.aborted) {
			reject(signal.reason)
			return
		}
		const abort = () => {
			clearTimeout(timer)
			reject(signal.reason)
		}
		const timer = setTimeout(() => {
			signal.removeEventListener('abort', abort)
			resolve()
		}, 150)
		signal.addEventListener('abort', abort, { once: true })
	})
}

// 每次挂载创建实例，两个示例共用实现但不共享可变数据。
export function createAccountService() {
	let rows = Array.from({ length: 12 }, (_, index) => ({
		id: index + 1,
		name: `示例用户${index + 1}`,
		email: `user${index + 1}@example.com`
	}))
	let nextId = 13
	let failNext = false
	const request: Required<
		Pick<
			UseCrudOptions<Account, AccountFilter, AccountValues, AccountDetail>,
			'list' | 'create' | 'update' | 'remove' | 'removeMany' | 'detail'
		>
	> = {
		list: async ({ filter, current, pageSize }, signal) => {
			await pause(signal)
			if (failNext) {
				failNext = false
				throw new Error('模拟查询失败，请重试')
			}
			const matching = rows.filter(row => row.name.includes(filter.name.trim()))
			return { data: matching.slice((current - 1) * pageSize, current * pageSize), total: matching.length }
		},
		create: async (values, signal) => {
			await pause(signal)
			if (rows.some(row => row.email === values.email)) throw new Error('邮箱已存在，请换一个邮箱')
			rows = [{ id: nextId++, ...values }, ...rows]
		},
		update: async (values, record, signal) => {
			await pause(signal)
			if (rows.some(row => row.id !== record.id && row.email === values.email))
				throw new Error('邮箱已存在，请换一个邮箱')
			rows = rows.map(row => (row.id === record.id ? { ...row, ...values } : row))
		},
		remove: async (record, signal) => {
			await pause(signal)
			rows = rows.filter(row => row.id !== record.id)
		},
		removeMany: async (records, signal) => {
			await pause(signal)
			const ids = new Set(records.map(record => record.id))
			rows = rows.filter(row => !ids.has(row.id))
		},
		detail: async (record, signal) => {
			await pause(signal)
			return { ...record, description: '示例数据仅保存在当前页面，重新加载后恢复。' }
		}
	}
	return {
		request,
		failNextQuery: () => {
			failNext = true
		}
	}
}
