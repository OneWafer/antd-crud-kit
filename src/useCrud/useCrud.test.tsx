import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { describe, expect, it, vi } from 'vitest'
import type { CrudResult, UseCrudOptions } from './index'
import { useCrud } from './index'

interface User {
	id: number
	name: string
}
interface Filter {
	keyword: string
}
interface Values {
	name: string
}
type Options = UseCrudOptions<User, Filter, Values>
const user: User = { id: 1, name: '示例用户' }
const page: CrudResult<User> = { data: [user], total: 25 }
const options = (overrides: Partial<Options> = {}): Options => ({
	initialFilter: { keyword: '' },
	list: vi.fn(async () => page),
	...overrides
})
function deferred<T>() {
	let resolve!: (value: T) => void
	let reject!: (reason: unknown) => void
	const promise = new Promise<T>((res, rej) => {
		resolve = res
		reject = rej
	})
	return { promise, resolve, reject }
}

describe('useCrud 本地页面流程', () => {
	it('自动查询与受控分页，无 namespace；重渲染不重新查询，刷新使用最新请求回调', async () => {
		const first = options()
		const { result, rerender } = renderHook((props: Options) => useCrud(props), { initialProps: first })
		await waitFor(() => expect(result.current.data).toEqual([user]))
		expect(first.list).toHaveBeenCalledExactlyOnceWith(
			{ filter: { keyword: '' }, current: 1, pageSize: 10 },
			expect.any(AbortSignal)
		)
		const latest = vi.fn(async () => ({ data: [{ id: 2, name: '新数据' }], total: 1 }))
		rerender({ ...first, list: latest })
		expect(latest).not.toHaveBeenCalled()
		await act(async () => {
			await result.current.refresh()
		})
		expect(result.current.data[0].id).toBe(2)
		expect(result.current.pagination.total).toBe(1)
		expect(result.current.listLoading).toBe(false)
	})

	it('autoSearch=false；搜索回第一页、保留每页条数，重置恢复挂载时的初始条件', async () => {
		const config = options({ autoSearch: false, initialCurrent: 2, initialFilter: { keyword: '初始' } })
		const { result, rerender } = renderHook((props: Options) => useCrud(props), { initialProps: config })
		expect(config.list).not.toHaveBeenCalled()
		await act(async () => {
			await result.current.setPage(3, 5)
		})
		await act(async () => {
			await result.current.search({ keyword: '搜索' })
		})
		expect(result.current.query).toEqual({ filter: { keyword: '搜索' }, current: 1, pageSize: 5 })
		rerender({ ...config, initialFilter: { keyword: '不重初始化' }, initialPageSize: 20, autoSearch: true })
		await act(async () => {
			await result.current.reset()
		})
		expect(result.current.query).toEqual({ filter: { keyword: '初始' }, current: 1, pageSize: 5 })
		expect(config.list).toHaveBeenCalledTimes(3)
	})

	it('同一事件内搜索后立即翻页使用新条件，不等待 setState', async () => {
		const config = options({ autoSearch: false })
		const { result } = renderHook(() => useCrud(config))
		await act(async () => {
			const search = result.current.search({ keyword: '新条件' })
			const paginate = result.current.setPage(2, 10)
			await Promise.all([search, paginate])
		})
		expect(config.list).toHaveBeenLastCalledWith(
			{ filter: { keyword: '新条件' }, current: 2, pageSize: 10 },
			expect.any(AbortSignal)
		)
	})

	it('旧列表请求即便忽略 AbortSignal 也不能覆盖新结果或 loading', async () => {
		const old = deferred<CrudResult<User>>()
		const latest = deferred<CrudResult<User>>()
		const list = vi.fn().mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise)
		const { result } = renderHook(() => useCrud(options({ list })))
		let search!: Promise<boolean>
		act(() => {
			search = result.current.search({ keyword: '最新' })
		})
		expect(list.mock.calls[0][1].aborted).toBe(true)
		await act(async () => {
			old.resolve(page)
			await old.promise
		})
		expect(result.current.data).toEqual([])
		expect(result.current.listLoading).toBe(true)
		await act(async () => {
			latest.resolve({ data: [{ id: 2, name: '最新' }], total: 1 })
			await search
		})
		expect(result.current.data[0].id).toBe(2)
		expect(result.current.listLoading).toBe(false)
	})

	it('被取代的请求失败静默处理，不覆盖新请求错误', async () => {
		const old = deferred<CrudResult<User>>()
		const latest = deferred<CrudResult<User>>()
		const list = vi.fn().mockReturnValueOnce(old.promise).mockReturnValueOnce(latest.promise)
		const { result } = renderHook(() => useCrud(options({ list })))
		act(() => {
			void result.current.refresh()
		})
		await act(async () => {
			old.reject(new Error('旧失败'))
		})
		expect(result.current.error).toBeNull()
		expect(result.current.listLoading).toBe(true)
		const failure = new Error('最新失败')
		await act(async () => {
			latest.reject(failure)
		})
		expect(result.current.error).toEqual({ operation: 'list', cause: failure })
		expect(result.current.listLoading).toBe(false)
	})

	it('刷新失败保留同页数据；切页失败不把旧页数据当成新页展示，可重试', async () => {
		const list = vi.fn(async () => page)
		const { result } = renderHook(() => useCrud(options({ list })))
		await waitFor(() => expect(result.current.data).toEqual([user]))
		list.mockRejectedValueOnce(new Error('刷新失败'))
		await act(async () => {
			expect(await result.current.refresh()).toBe(false)
		})
		expect(result.current.data).toEqual([user])
		list.mockRejectedValueOnce(new Error('分页失败'))
		await act(async () => {
			await result.current.setPage(2, 10)
		})
		expect(result.current.data).toEqual([])
		expect(result.current.query.current).toBe(2)
		await act(async () => {
			expect(await result.current.refresh()).toBe(true)
		})
		expect(result.current.error).toBeNull()
		expect(result.current.data).toEqual([user])
	})

	it.each([
		{ data: null, total: 1 },
		{ data: [], total: -1 },
		{ data: [], total: 1.5 },
		{ data: [], total: NaN }
	])('校验列表响应边界 %j', async invalid => {
		const list = vi.fn(async () => invalid as unknown as CrudResult<User>)
		const { result } = renderHook(() => useCrud(options({ list })))
		await waitFor(() => expect(result.current.error?.cause).toBeInstanceOf(TypeError))
		expect(result.current.data).toEqual([])
		expect(result.current.listLoading).toBe(false)
	})

	it('页码和每页条数必须为正安全整数', () => {
		expect(() => renderHook(() => useCrud(options({ initialPageSize: 0 })))).toThrow(RangeError)
		const { result } = renderHook(() => useCrud(options({ autoSearch: false })))
		expect(() => result.current.setPage(-1, 10)).toThrow(RangeError)
		expect(() => result.current.setPage(1, 1.5)).toThrow(RangeError)
	})

	it('新增和编辑显式适配表单值，写入成功关闭弹窗并刷新当前查询', async () => {
		const create = vi.fn(async () => {})
		const update = vi.fn(async () => {})
		const config = options({ autoSearch: false, create, update })
		const { result } = renderHook(() => useCrud(config))
		act(() => result.current.openCreate({ name: '默认' }))
		expect(result.current.editor).toEqual({ mode: 'create', values: { name: '默认' } })
		await act(async () => {
			expect(await result.current.submit({ name: '新增' })).toBe(true)
		})
		expect(create).toHaveBeenCalledExactlyOnceWith({ name: '新增' }, expect.any(AbortSignal))
		expect(result.current.editor).toBeNull()
		act(() => result.current.openEdit(user, { name: user.name }))
		await act(async () => {
			await result.current.submit({ name: '编辑后' })
		})
		expect(update).toHaveBeenCalledExactlyOnceWith({ name: '编辑后' }, user, expect.any(AbortSignal))
		expect(config.list).toHaveBeenCalledTimes(2)
		expect(result.current.saveLoading).toBe(false)
	})

	it('保存失败保持弹窗与输入回填，不刷新，可再次提交', async () => {
		const failure = new Error('保存失败')
		const create = vi.fn().mockRejectedValueOnce(failure).mockResolvedValueOnce(undefined)
		const config = options({ autoSearch: false, create })
		const { result } = renderHook(() => useCrud(config))
		act(() => result.current.openCreate({ name: '草稿' }))
		await act(async () => {
			expect(await result.current.submit({ name: '草稿' })).toBe(false)
		})
		expect(result.current.editor?.values).toEqual({ name: '草稿' })
		expect(result.current.error).toEqual({ operation: 'save', cause: failure })
		expect(config.list).not.toHaveBeenCalled()
		await act(async () => {
			expect(await result.current.submit({ name: '草稿' })).toBe(true)
		})
		expect(result.current.editor).toBeNull()
	})

	it('写入成功但刷新失败仍返回成功，关闭弹窗并报告 list 错误', async () => {
		const create = vi.fn(async () => {})
		const list = vi.fn(async () => {
			throw new Error('刷新失败')
		})
		const { result } = renderHook(() => useCrud(options({ autoSearch: false, create, list })))
		act(() => result.current.openCreate())
		await act(async () => {
			expect(await result.current.submit({ name: '新增' })).toBe(true)
		})
		expect(result.current.editor).toBeNull()
		expect(result.current.error?.operation).toBe('list')
		expect(create).toHaveBeenCalledTimes(1)
	})

	it('阻止重复或并发写入；旧保存成功不关闭后来打开的新弹窗', async () => {
		const saving = deferred<unknown>()
		const create = vi.fn(() => saving.promise)
		const remove = vi.fn(async () => {})
		const { result } = renderHook(() => useCrud(options({ autoSearch: false, create, remove })))
		let pending!: Promise<boolean>
		act(() => {
			result.current.openCreate()
			pending = result.current.submit({ name: '旧新增' })
		})
		expect(result.current.saveLoading).toBe(true)
		await act(async () => {
			expect(await result.current.submit({ name: '重复' })).toBe(false)
			expect(await result.current.remove(user)).toBe(false)
			result.current.closeEditor()
			result.current.openEdit(user, { name: '新弹窗' })
		})
		await act(async () => {
			saving.resolve(undefined)
			await pending
		})
		expect(create).toHaveBeenCalledTimes(1)
		expect(remove).not.toHaveBeenCalled()
		expect(result.current.editor?.mode).toBe('edit')
	})

	it('删除空末页时根据服务端总数回退并重新取有效页', async () => {
		const remove = vi.fn(async () => {})
		const list = vi
			.fn()
			.mockResolvedValueOnce({ data: [{ id: 11, name: '最后一条' }], total: 11 })
			.mockResolvedValueOnce({ data: [], total: 10 })
			.mockResolvedValueOnce({ data: [user], total: 10 })
		const { result } = renderHook(() => useCrud(options({ initialCurrent: 2, list, remove })))
		await waitFor(() => expect(result.current.data[0]?.id).toBe(11))
		await act(async () => {
			expect(await result.current.remove(result.current.data[0])).toBe(true)
		})
		expect(result.current.query.current).toBe(1)
		expect(result.current.data).toEqual([user])
		expect(list.mock.calls.map(call => call[0].current)).toEqual([2, 2, 1])
		expect(result.current.pagination.total).toBe(10)
	})

	it('删除失败保留选择，不刷新；批量删除只调用显式 removeMany，成功清空选择', async () => {
		const failure = new Error('删除失败')
		const remove = vi.fn(async () => {
			throw failure
		})
		const removeMany = vi.fn(async () => {})
		const config = options({ autoSearch: false, remove, removeMany })
		const { result } = renderHook(() => useCrud(config))
		act(() => result.current.rowSelection.onChange([1], [user]))
		await act(async () => {
			expect(await result.current.remove(user)).toBe(false)
		})
		expect(result.current.selectedRows).toEqual([user])
		expect(result.current.error).toEqual({ operation: 'remove', cause: failure })
		expect(config.list).not.toHaveBeenCalled()
		await act(async () => {
			expect(await result.current.removeSelected()).toBe(true)
		})
		expect(removeMany).toHaveBeenCalledExactlyOnceWith([user], expect.any(AbortSignal))
		expect(result.current.selectedRows).toEqual([])
		expect(result.current.rowSelection.selectedRowKeys).toEqual([])
	})

	it('未配置写入或详情回调反馈错误；无选择不发批量请求，不隐式逐条删除', async () => {
		const remove = vi.fn(async () => {})
		const { result } = renderHook(() => useCrud(options({ autoSearch: false, remove })))
		await act(async () => {
			expect(await result.current.removeSelected()).toBe(false)
		})
		act(() => result.current.rowSelection.onChange([1], [user]))
		await act(async () => {
			expect(await result.current.removeSelected()).toBe(false)
		})
		expect(remove).not.toHaveBeenCalled()
		expect(result.current.error?.operation).toBe('remove')
		act(() => result.current.openCreate())
		await act(async () => {
			expect(await result.current.submit({ name: '无请求' })).toBe(false)
		})
		expect(result.current.error?.operation).toBe('save')
		await act(async () => {
			expect(await result.current.openDetail(user)).toBe(false)
		})
		expect(result.current.error?.operation).toBe('detail')
	})

	it('选择仅属于当前查询页，分页和搜索清空选择', async () => {
		const { result } = renderHook(() => useCrud(options({ autoSearch: false })))
		act(() => result.current.rowSelection.onChange([1], [user]))
		await act(async () => {
			await result.current.setPage(2, 10)
		})
		expect(result.current.selectedRows).toEqual([])
		act(() => result.current.rowSelection.onChange([1], [user]))
		await act(async () => {
			await result.current.search({ keyword: '新查询' })
		})
		expect(result.current.rowSelection.selectedRowKeys).toEqual([])
	})

	it('详情支持独立返回类型，快速切换和关闭忽略旧结果', async () => {
		const old = deferred<{ description: string }>()
		const next = deferred<{ description: string }>()
		const detail = vi.fn().mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise)
		const { result } = renderHook(() =>
			useCrud<User, Filter, Values, { description: string }>({
				initialFilter: { keyword: '' },
				list: async () => page,
				autoSearch: false,
				detail
			})
		)
		act(() => {
			void result.current.openDetail(user)
		})
		expect(result.current.detailOpen).toBe(true)
		expect(result.current.detailLoading).toBe(true)
		act(() => {
			void result.current.openDetail({ id: 2, name: '新详情' })
		})
		expect(detail.mock.calls[0][1].aborted).toBe(true)
		await act(async () => {
			old.resolve({ description: '旧' })
		})
		expect(result.current.detail).toBeUndefined()
		await act(async () => {
			next.resolve({ description: '新' })
		})
		expect(result.current.detail).toEqual({ description: '新' })
		act(() => result.current.closeDetail())
		expect(result.current.detailOpen).toBe(false)
		expect(result.current.detail).toBeUndefined()
	})

	it('关闭正在加载的详情会中止请求，失败不重新打开弹窗', async () => {
		const pending = deferred<User>()
		const detail = vi.fn<NonNullable<Options['detail']>>(() => pending.promise)
		const { result } = renderHook(() => useCrud(options({ autoSearch: false, detail })))
		act(() => {
			void result.current.openDetail(user)
		})
		act(() => result.current.closeDetail())
		await act(async () => {
			pending.reject(new Error('关闭后的失败'))
		})
		expect(detail.mock.calls[0][1].aborted).toBe(true)
		expect(result.current.detailOpen).toBe(false)
		expect(result.current.detailLoading).toBe(false)
		expect(result.current.error).toBeNull()
	})

	it('详情请求失败保留弹窗并释放 loading，错误可供页面展示', async () => {
		const failure = new Error('详情失败')
		const { result } = renderHook(() =>
			useCrud(
				options({
					autoSearch: false,
					detail: async () => {
						throw failure
					}
				})
			)
		)
		await act(async () => {
			expect(await result.current.openDetail(user)).toBe(false)
		})
		expect(result.current.detailOpen).toBe(true)
		expect(result.current.detailLoading).toBe(false)
		expect(result.current.error).toEqual({ operation: 'detail', cause: failure })
	})

	it('卸载中止列表、写入与详情；忽略信号的晚到请求不触发刷新或错误', async () => {
		const reading = deferred<CrudResult<User>>()
		const writing = deferred<unknown>()
		const viewing = deferred<User>()
		const list = vi.fn<Options['list']>(() => reading.promise)
		const create = vi.fn<NonNullable<Options['create']>>(() => writing.promise)
		const detail = vi.fn<NonNullable<Options['detail']>>(() => viewing.promise)
		const { result, unmount } = renderHook(() => useCrud(options({ list, create, detail })))
		act(() => {
			result.current.openCreate()
			void result.current.submit({ name: '新增' })
			void result.current.openDetail(user)
		})
		unmount()
		expect(list.mock.calls[0][1].aborted).toBe(true)
		expect(create.mock.calls[0][1].aborted).toBe(true)
		expect(detail.mock.calls[0][1].aborted).toBe(true)
		await act(async () => {
			reading.resolve(page)
			writing.resolve(undefined)
			viewing.reject(new Error('晚到'))
		})
		expect(list).toHaveBeenCalledTimes(1)
	})

	it('StrictMode 重挂载忽略首次查询；不同 Hook 实例状态隔离', async () => {
		const first = deferred<CrudResult<User>>()
		const list = vi.fn().mockReturnValueOnce(first.promise).mockResolvedValueOnce(page)
		const { result } = renderHook(() => useCrud(options({ list })), { wrapper: StrictMode })
		await waitFor(() => expect(result.current.data).toEqual([user]))
		expect(list).toHaveBeenCalledTimes(2)
		expect(list.mock.calls[0][1].aborted).toBe(true)
		await act(async () => {
			first.resolve({ data: [], total: 0 })
		})
		expect(result.current.data).toEqual([user])
		const second = renderHook(() => useCrud(options({ autoSearch: false })))
		act(() => result.current.openCreate())
		expect(second.result.current.editor).toBeNull()
		expect(second.result.current.data).toEqual([])
	})
})
