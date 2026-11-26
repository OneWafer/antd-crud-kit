import { composeStories } from '@storybook/react-vite'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import * as stories from './useCrud.stories'

const { Basic } = composeStories(stories)
const pageLink = (page: string) => screen.getByTitle(page).querySelector('a') as Element
const tableRows = (container: HTMLElement) => container.querySelectorAll('tr[data-row-key]')

describe('useCrud 组合页面示例', () => {
	it('首次每页十条，分页连续编号，搜索回第一页，重置和错误重试可用', async () => {
		const { container } = render(<Basic />)
		await screen.findByRole('cell', { name: '示例用户10' })
		expect(tableRows(container)).toHaveLength(10)
		fireEvent.click(pageLink('2'))
		await screen.findByRole('cell', { name: '示例用户12' })
		expect(Array.from(tableRows(container), row => row.querySelector('td:nth-child(2)')?.textContent)).toEqual([
			'11',
			'12'
		])
		fireEvent.change(screen.getByPlaceholderText('按姓名查询'), { target: { value: '示例用户3' } })
		fireEvent.click(screen.getByRole('button', { name: /搜\s*索/ }))
		await screen.findByRole('cell', { name: '示例用户3' })
		expect(tableRows(container)).toHaveLength(1)
		fireEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
		await screen.findByRole('cell', { name: '示例用户10' })
		expect((screen.getByPlaceholderText('按姓名查询') as HTMLInputElement).value).toBe('')
		fireEvent.click(screen.getByRole('button', { name: '模拟查询失败' }))
		await screen.findByText('模拟查询失败，请重试')
		fireEvent.click(screen.getByRole('button', { name: '重试查询' }))
		await waitFor(() => expect(screen.queryByText('模拟查询失败，请重试')).toBeNull())
		await screen.findByRole('cell', { name: '示例用户10' })
	})

	it('新建校验、保存失败保留输入、新增成功刷新，编辑回填并保存', async () => {
		render(<Basic />)
		await screen.findByRole('cell', { name: '示例用户1' })
		fireEvent.click(screen.getByRole('button', { name: '新建账号' }))
		let dialog = await screen.findByRole('dialog', { name: '新建账号' })
		fireEvent.click(within(dialog).getByRole('button', { name: /保\s*存/ }))
		await within(dialog).findByText('请输入姓名')
		fireEvent.change(within(dialog).getByLabelText('姓名'), { target: { value: '新增示例' } })
		fireEvent.change(within(dialog).getByLabelText('邮箱'), { target: { value: 'user1@example.com' } })
		fireEvent.click(within(dialog).getByRole('button', { name: /保\s*存/ }))
		await within(dialog).findByText('邮箱已存在，请换一个邮箱')
		expect((within(dialog).getByLabelText('姓名') as HTMLInputElement).value).toBe('新增示例')
		fireEvent.change(within(dialog).getByLabelText('邮箱'), { target: { value: 'new@example.com' } })
		fireEvent.click(within(dialog).getByRole('button', { name: /保\s*存/ }))
		await screen.findByRole('cell', { name: '新增示例' })
		await waitFor(() => expect(dialog.className).toContain('ant-zoom-leave'))
		fireEvent.click(screen.getAllByRole('button', { name: '编辑' })[0])
		dialog = await screen.findByRole('dialog', { name: '编辑账号' })
		expect((within(dialog).getByLabelText('姓名') as HTMLInputElement).value).toBe('新增示例')
		fireEvent.change(within(dialog).getByLabelText('姓名'), { target: { value: '编辑示例' } })
		fireEvent.click(within(dialog).getByRole('button', { name: /保\s*存/ }))
		await screen.findByRole('cell', { name: '编辑示例' })
		await waitFor(() => expect(dialog.className).toContain('ant-zoom-leave'))
	})

	it('详情读取与关闭，单条删除先确认，文档公开接线而不展开内部实例', async () => {
		render(<Basic />)
		await screen.findByRole('cell', { name: '示例用户1' })
		fireEvent.click(screen.getAllByRole('button', { name: '详情' })[0])
		// antd 测试模式将弹窗标题 id 固定为 test-id，多个弹窗须在可见 dialog 内检查标题
		const detail = await screen.findByRole('dialog')
		expect(within(detail).getByText('账号详情')).toBeTruthy()
		await within(detail).findByText('user1@example.com')
		fireEvent.click(within(detail).getByRole('button', { name: /关\s*闭/ }))
		// jsdom 不完成 CSS 离场动画，验证关闭状态而非等待节点消失
		await waitFor(() => expect(detail.className).toContain('ant-zoom-leave'))
		fireEvent.click(screen.getAllByRole('button', { name: '删除' })[0])
		await screen.findByText('确认删除？')
		expect(screen.getByRole('cell', { name: '示例用户1' })).toBeTruthy()
		fireEvent.click(screen.getByRole('button', { name: /确\s*认/ }))
		await waitFor(() => expect(screen.queryByRole('cell', { name: '示例用户1' })).toBeNull())
		const source = Basic.parameters.docs.source
		expect(source.type).toBe('code')
		expect(source.code).toContain('useCrud<User, Filter, Values>')
		expect(source.code).toContain('removeMany: deleteAccounts')
		expect(source.code).toContain('pagination={crud.pagination}')
		expect(source.code).toContain("import 'antd-crud-kit/style.css'")
		expect(source.code).not.toMatch(/useModel|namespace|__INTERNAL__|getInternalHooks|\.\.\.args/)
	})

	it('选择与批量删除联动，删除成功清空选择，每个示例挂载都有独立种子数据', async () => {
		const { container, unmount } = render(<Basic />)
		await screen.findByRole('cell', { name: '示例用户10' })
		const checkboxes = screen.getAllByRole('checkbox')
		fireEvent.click(checkboxes[1])
		fireEvent.click(checkboxes[2])
		expect(screen.getByText('已选择 2 项')).toBeTruthy()
		fireEvent.click(screen.getByRole('button', { name: '批量删除' }))
		await screen.findByText('确认删除选中的 2 个账号？')
		fireEvent.click(screen.getByRole('button', { name: /确\s*认/ }))
		await waitFor(() => expect(screen.queryByRole('cell', { name: '示例用户1' })).toBeNull())
		await screen.findByRole('cell', { name: '示例用户12' })
		expect(tableRows(container)).toHaveLength(10)
		expect(screen.getByText('已选择 0 项')).toBeTruthy()
		unmount()
		render(<Basic />)
		await screen.findByRole('cell', { name: '示例用户1' })
	})
})
