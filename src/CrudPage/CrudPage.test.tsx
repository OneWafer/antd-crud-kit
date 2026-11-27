import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CrudPageConfig, CrudPageContext } from './index'
import { CrudPage } from './index'

interface User {
	id: number
	name: string
	email: string
}
interface Filter {
	name: string
}
interface Values {
	name: string
	email: string
}
interface Detail {
	email: string
	description: string
}
type Config = CrudPageConfig<User, Filter, Values, Detail>

function fixture() {
	let rows: User[] = Array.from({ length: 12 }, (_, index) => ({
		id: index + 1,
		name: `用户${index + 1}`,
		email: `user${index + 1}@example.com`
	}))
	const list = vi.fn<Config['request']['list']>(async ({ filter, current, pageSize }) => {
		const matching = rows.filter(row => row.name.includes(filter.name))
		return { data: matching.slice((current - 1) * pageSize, current * pageSize), total: matching.length }
	})
	const create = vi.fn<NonNullable<Config['request']['create']>>(async values => {
		rows = [{ id: 13, ...values }, ...rows]
	})
	const update = vi.fn<NonNullable<Config['request']['update']>>(async (values, record) => {
		rows = rows.map(row => (row.id === record.id ? { ...row, ...values } : row))
	})
	const remove = vi.fn<NonNullable<Config['request']['remove']>>(async record => {
		rows = rows.filter(row => row.id !== record.id)
	})
	const removeMany = vi.fn<NonNullable<Config['request']['removeMany']>>(async records => {
		const ids = new Set(records.map(record => record.id))
		rows = rows.filter(row => !ids.has(row.id))
	})
	const detail = vi.fn<NonNullable<Config['request']['detail']>>(async record => ({
		email: record.email,
		description: '详情内容'
	}))
	const config: Config = {
		title: '账号管理',
		entityName: '账号',
		initialFilter: { name: '' },
		rowKey: 'id',
		request: { list, create, update, remove, removeMany, detail },
		search: {
			display: 'flex',
			fields: [{ name: 'name', label: '姓名', widget: 'Input', widgetProps: { placeholder: '查询姓名' } }]
		},
		table: {
			columns: [
				{ title: '姓名', dataIndex: 'name' },
				{ title: '邮箱', dataIndex: 'email' }
			],
			showIndex: true
		},
		form: {
			createValues: { name: '', email: '' },
			toValues: record => ({ name: record.name, email: record.email }),
			fields: [
				{ name: 'name', label: '姓名', widget: 'Input', rules: [{ required: true, message: '请输入姓名' }] },
				{ name: 'email', label: '邮箱', widget: 'Input', rules: [{ required: true, message: '请输入邮箱' }] }
			]
		},
		detail: {
			render: value => (
				<p>
					{value.email}：{value.description}
				</p>
			)
		}
	}
	return { config, list, create, update, remove, removeMany, detail }
}
const click = (name: string | RegExp) =>
	fireEvent.click(screen.getByRole('button', { name: typeof name === 'string' ? new RegExp(name) : name }))
const page = (value: string) => fireEvent.click(screen.getByTitle(value).querySelector('a') as Element)
const firstAction = (name: string) => fireEvent.click(screen.getAllByRole('button', { name })[0])
const dialog = () => screen.getByRole('dialog')
const fill = (label: string, value: string) =>
	fireEvent.change(within(dialog()).getByLabelText(label), { target: { value } })
const save = () => fireEvent.click(within(dialog()).getByRole('button', { name: /保\s*存/ }))
const confirm = () => click(/确\s*认/)
const rowsIn = (container: HTMLElement) => container.querySelectorAll('tr[data-row-key]')

describe('配置式 CrudPage', () => {
	it('只传 config 即可自动查询、十条分页、搜索重置，表格配置与自适应样式透传', async () => {
		const { config, list } = fixture()
		config.autoHeight = true
		const { container } = render(<CrudPage config={config} className='accounts' style={{ height: 500 }} />)
		await screen.findByRole('cell', { name: '用户10' })
		expect(rowsIn(container)).toHaveLength(10)
		expect(container.firstElementChild?.className).toContain('crud-kit-page-auto-height accounts')
		expect(container.querySelector('.crud-kit-table-auto-height')).toBeTruthy()
		page('2')
		await screen.findByRole('cell', { name: '用户12' })
		expect(Array.from(rowsIn(container), row => row.querySelector('td:nth-child(2)')?.textContent)).toEqual([
			'11',
			'12'
		])
		fireEvent.change(screen.getByPlaceholderText('查询姓名'), { target: { value: '用户3' } })
		click(/搜\s*索/)
		await screen.findByRole('cell', { name: '用户3' })
		expect(rowsIn(container)).toHaveLength(1)
		expect(list.mock.lastCall?.[0]).toEqual({ filter: { name: '用户3' }, current: 1, pageSize: 10 })
		click(/重\s*置/)
		await screen.findByRole('cell', { name: '用户10' })
		expect((screen.getByPlaceholderText('查询姓名') as HTMLInputElement).value).toBe('')
	})

	it('列表失败显示重试入口，回调重新创建不重复查询，重试使用最新接口', async () => {
		const { config, list } = fixture()
		config.request.list = vi.fn().mockRejectedValue(new Error('列表不可用'))
		const { rerender } = render(<CrudPage config={config} />)
		await screen.findByText('列表不可用')
		rerender(<CrudPage config={{ ...config, request: { ...config.request, list } }} />)
		expect(list).not.toHaveBeenCalled()
		click('重试查询')
		await screen.findByRole('cell', { name: '用户10' })
		expect(screen.queryByText('列表不可用')).toBeNull()
	})

	it('新建校验、保存失败保留草稿，成功关闭刷新；编辑显式映射值并提交原记录', async () => {
		const { config, create, update } = fixture()
		create.mockRejectedValueOnce(new Error('保存失败'))
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户1' })
		click('新建账号')
		save()
		await within(dialog()).findByText('请输入姓名')
		fill('姓名', '新增用户')
		fill('邮箱', 'new@example.com')
		save()
		await within(dialog()).findByText('保存失败')
		expect((within(dialog()).getByLabelText('姓名') as HTMLInputElement).value).toBe('新增用户')
		save()
		await screen.findByRole('cell', { name: '新增用户' })
		await waitFor(() => expect(dialog().className).toContain('ant-zoom-leave'))
		firstAction('编辑')
		expect((within(dialog()).getByLabelText('邮箱') as HTMLInputElement).value).toBe('new@example.com')
		fill('姓名', '修改用户')
		save()
		await screen.findByRole('cell', { name: '修改用户' })
		expect(update.mock.calls[0][0]).toEqual({ name: '修改用户', email: 'new@example.com' })
		expect(update.mock.calls[0][1]).toEqual({ id: 13, name: '新增用户', email: 'new@example.com' })
		expect(update.mock.calls[0][2]).toBeInstanceOf(AbortSignal)
	})

	it('取消失败的编辑后再次打开不展示旧错误，草稿恢复默认值', async () => {
		const { config, create } = fixture()
		create.mockRejectedValue(new Error('旧错误'))
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户1' })
		click('新建账号')
		fill('姓名', '未保存草稿')
		fill('邮箱', 'draft@example.com')
		save()
		await within(dialog()).findByText('旧错误')
		fireEvent.click(within(dialog()).getByRole('button', { name: /取\s*消/ }))
		await waitFor(() => expect(dialog().className).toContain('ant-zoom-leave'))
		click('新建账号')
		expect(within(dialog()).queryByText('旧错误')).toBeNull()
		expect((within(dialog()).getByLabelText('姓名') as HTMLInputElement).value).toBe('')
	})

	it('写入成功而刷新失败只显示列表错误，不重复保存', async () => {
		const { config, list, create } = fixture()
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户1' })
		click('新建账号')
		fill('姓名', '已保存')
		fill('邮箱', 'saved@example.com')
		list.mockRejectedValueOnce(new Error('刷新失败'))
		save()
		await screen.findByText('刷新失败')
		await waitFor(() => expect(dialog().className).toContain('ant-zoom-leave'))
		click('重试查询')
		await screen.findByRole('cell', { name: '已保存' })
		expect(create).toHaveBeenCalledTimes(1)
	})

	it('单条删除必须确认，删除最后一页后自动回退并重新查询有效页', async () => {
		const { config, remove, list } = fixture()
		config.initialPageSize = 11
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户11' })
		page('2')
		await screen.findByRole('cell', { name: '用户12' })
		firstAction('删除')
		await screen.findByText('确认删除？')
		expect(remove).not.toHaveBeenCalled()
		confirm()
		await screen.findByRole('cell', { name: '用户11' })
		expect(screen.queryByRole('cell', { name: '用户12' })).toBeNull()
		expect(list.mock.lastCall?.[0].current).toBe(1)
	})

	it('批量删除失败保留选择，确认重试成功后清空选择并刷新', async () => {
		const { config, removeMany } = fixture()
		removeMany.mockRejectedValueOnce(new Error('删除失败'))
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户10' })
		expect((screen.getByRole('button', { name: '批量删除' }) as HTMLButtonElement).disabled).toBe(true)
		fireEvent.click(screen.getAllByRole('checkbox')[1])
		fireEvent.click(screen.getAllByRole('checkbox')[2])
		click('批量删除')
		await screen.findByText('确认删除选中的 2 项？')
		confirm()
		await screen.findByText('删除失败')
		expect(screen.getByText('已选择 2 项')).toBeTruthy()
		click('批量删除')
		confirm()
		await screen.findByRole('cell', { name: '用户12' })
		expect(screen.getByText('已选择 0 项')).toBeTruthy()
		expect(removeMany.mock.calls[1][0].map(row => row.id)).toEqual([1, 2])
	})

	it('详情支持独立响应类型，错误在弹窗展示，关闭中止未完成请求', async () => {
		const { config, detail } = fixture()
		detail.mockRejectedValueOnce(new Error('详情不可用'))
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户1' })
		firstAction('详情')
		await within(dialog()).findByText('详情不可用')
		fireEvent.click(within(dialog()).getByRole('button', { name: /关\s*闭/ }))
		await waitFor(() => expect(dialog().className).toContain('ant-zoom-leave'))
		firstAction('详情')
		await within(dialog()).findByText('user1@example.com：详情内容')
		fireEvent.click(within(dialog()).getByRole('button', { name: /关\s*闭/ }))
		detail.mockImplementationOnce(() => new Promise(() => {}))
		firstAction('详情')
		await within(dialog()).findByLabelText('正在加载详情')
		fireEvent.click(within(dialog()).getByRole('button', { name: /关\s*闭/ }))
		expect(detail.mock.lastCall?.[1].aborted).toBe(true)
	})

	it('toolbar 完全控制顺序与可见项，自定义异步操作互斥并捕获错误', async () => {
		const { config } = fixture()
		let reject: (reason: unknown) => void = () => {}
		const operation = vi.fn(
			() =>
				new Promise<void>((_, fail) => {
					reject = fail
				})
		)
		config.toolbar = [
			{ key: 'custom', title: '自定义操作', onClick: operation },
			{ key: 'refresh', title: '重新加载', action: 'refresh' },
			{ key: 'hidden', title: '隐藏操作', onClick: () => {}, hidden: () => true }
		]
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户1' })
		expect(
			within(screen.getByRole('toolbar'))
				.getAllByRole('button')
				.map(node => node.textContent)
		).toEqual(['自定义操作', '重新加载'])
		expect(screen.queryByRole('button', { name: '新建账号' })).toBeNull()
		click('自定义操作')
		click('自定义操作')
		expect(operation).toHaveBeenCalledTimes(1)
		expect((screen.getByRole('button', { name: /重新加载/ }) as HTMLButtonElement).disabled).toBe(true)
		expect((screen.getAllByRole('button', { name: '编辑' })[0] as HTMLButtonElement).disabled).toBe(true)
		await act(async () => {
			reject(new Error('自定义操作失败'))
		})
		await screen.findByText('自定义操作失败')
		expect((screen.getByRole('button', { name: /重新加载/ }) as HTMLButtonElement).disabled).toBe(false)
	})

	it('自定义行操作接收原记录与 Hook 上下文，保留显隐、禁用与错误处理', async () => {
		const { config } = fixture()
		const onClick = vi.fn(async (_record: User, crud: CrudPageContext<User, Filter, Values, Detail>) => {
			expect(crud.data).toHaveLength(10)
			throw new Error('业务操作失败')
		})
		config.actions = [
			{ key: 'custom', title: '检查账号', onClick, hidden: row => row.id > 2, disabled: row => row.id === 2 }
		]
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户10' })
		expect(screen.getAllByRole('button', { name: '检查账号' })).toHaveLength(2)
		firstAction('检查账号')
		await screen.findByText('业务操作失败')
		expect(onClick.mock.calls[0][0].id).toBe(1)
		expect((screen.getAllByRole('button', { name: '检查账号' })[1] as HTMLButtonElement).disabled).toBe(true)
	})

	it('自定义行操作 onError 接管错误反馈，执行期间仅触发行转圈', async () => {
		const { config } = fixture()
		let reject: (reason: unknown) => void = () => {}
		const onError = vi.fn()
		config.actions = [
			{
				key: 'custom',
				title: '行操作',
				onClick: () =>
					new Promise<void>((_, fail) => {
						reject = fail
					}),
				onError
			}
		]
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户10' })
		const buttons = () => screen.getAllByRole('button', { name: /行操作/ })
		firstAction('行操作')
		await waitFor(() => expect(buttons()[0].classList.contains('ant-btn-loading')).toBe(true))
		expect(buttons()[1].classList.contains('ant-btn-loading')).toBe(false)
		expect((buttons()[1] as HTMLButtonElement).disabled).toBe(true)
		await act(async () => {
			reject(new Error('操作失败'))
		})
		expect(onError).toHaveBeenCalledTimes(1)
		expect((onError.mock.calls[0][0] as Error).message).toBe('操作失败')
		expect(screen.queryByText('操作失败')).toBeNull()
		await waitFor(() => expect(buttons()[0].classList.contains('ant-btn-loading')).toBe(false))
		expect((buttons()[1] as HTMLButtonElement).disabled).toBe(false)
	})

	it('行操作保留显式配置的按行 loading 与布尔 loading', async () => {
		const { config, detail } = fixture()
		const onClick = vi.fn()
		config.actions = [
			{ key: 'custom', title: '行操作', onClick, loading: record => record.id === 1 },
			{ key: 'detail', title: '详情', action: 'detail', loading: true }
		]
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户1' })
		const [first, second] = screen.getAllByRole('button', { name: /行操作/ })
		const detailButtons = screen.getAllByRole('button', { name: /详情/ })
		expect(first.classList.contains('ant-btn-loading')).toBe(true)
		expect(second.classList.contains('ant-btn-loading')).toBe(false)
		expect(detailButtons.every(button => button.classList.contains('ant-btn-loading'))).toBe(true)
		fireEvent.click(first)
		fireEvent.click(detailButtons[0])
		expect(onClick).not.toHaveBeenCalled()
		expect(detail).not.toHaveBeenCalled()
		fireEvent.click(second)
		await waitFor(() =>
			expect(onClick).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 2 }), expect.anything())
		)
	})

	it.each([
		['字段', 'id'],
		['函数', (record: User) => record.email]
	] as const)('使用%s形式的 rowKey，刷新替换记录后仍只在触发行显示 loading', async (_, rowKey) => {
		const { config, list } = fixture()
		config.rowKey = rowKey
		let finish = () => {}
		const pending = new Promise<void>(resolve => {
			finish = resolve
		})
		config.actions = [
			{
				key: 'custom',
				title: '行操作',
				onClick: async (_record, crud) => {
					await crud.refresh()
					await pending
				}
			}
		]
		render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户1' })
		list.mockResolvedValueOnce({
			data: [
				{ id: typeof rowKey === 'function' ? 3 : 1, name: '更新后的记录', email: 'user1@example.com' },
				{ id: 2, name: '其他记录', email: 'user2@example.com' }
			],
			total: 2
		})
		firstAction('行操作')
		await screen.findByRole('cell', { name: '更新后的记录' })
		const [active, other] = screen.getAllByRole('button', { name: /行操作/ })
		expect(active.classList.contains('ant-btn-loading')).toBe(true)
		expect(other.classList.contains('ant-btn-loading')).toBe(false)
		await act(async () => {
			finish()
		})
		expect(active.classList.contains('ant-btn-loading')).toBe(false)
	})

	it('只读页面不展示未配置能力，空数组可关闭默认工具栏与操作栏', async () => {
		const { config, list } = fixture()
		config.request = { list }
		delete config.form
		delete config.detail
		delete config.search
		config.actions = []
		config.toolbar = []
		const { container } = render(<CrudPage config={config} />)
		await screen.findByRole('cell', { name: '用户10' })
		expect(screen.queryByRole('toolbar')).toBeNull()
		expect(screen.queryByRole('checkbox')).toBeNull()
		expect(screen.queryByRole('columnheader', { name: '操作' })).toBeNull()
		expect(container.querySelector('form')).toBeNull()
	})

	it('autoSearch=false 使用初始分页，翻页发起请求，卸载取消列表', async () => {
		const { config, list } = fixture()
		config.autoSearch = false
		config.initialCurrent = 2
		config.initialPageSize = 5
		const { unmount } = render(<CrudPage config={config} />)
		expect(list).not.toHaveBeenCalled()
		click(/刷\s*新/)
		await screen.findByRole('cell', { name: '用户6' })
		expect(list.mock.calls[0][0]).toEqual({ filter: { name: '' }, current: 2, pageSize: 5 })
		list.mockImplementationOnce(() => new Promise(() => {}))
		page('1')
		unmount()
		expect(list.mock.lastCall?.[1].aborted).toBe(true)
	})

	it('多个页面的数据与表单名称隔离；toValues 的业务异常被反馈', async () => {
		const first = fixture()
		const second = fixture()
		first.config.form = {
			...first.config.form,
			toValues: () => {
				throw new Error('回填失败')
			}
		}
		const { container } = render(
			<>
				<CrudPage config={first.config} />
				<CrudPage config={second.config} />
			</>
		)
		await waitFor(() => expect(screen.getAllByRole('cell', { name: '用户10' })).toHaveLength(2))
		const ids = Array.from(container.ownerDocument.querySelectorAll('input[id]'), node => node.id)
		expect(new Set(ids).size).toBe(ids.length)
		firstAction('编辑')
		await screen.findByText('回填失败')
		expect(screen.queryByRole('dialog')).toBeNull()
	})

	it.each(['form', 'toValues', 'detail'] as const)('缺少必要的 %s 配置立即报错', missing => {
		const { config } = fixture()
		if (missing === 'form') delete config.form
		if (missing === 'toValues') config.form = { ...config.form, toValues: undefined }
		if (missing === 'detail') delete config.detail
		expect(() => render(<CrudPage config={config} />)).toThrow(TypeError)
	})
})
