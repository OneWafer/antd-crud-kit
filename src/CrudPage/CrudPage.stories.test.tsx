import { composeStories } from '@storybook/react-vite'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createAccountService } from '../examples/accountService'
import * as stories from './CrudPage.stories'

const { Basic } = composeStories(stories)

describe('CrudPage 配置示例', () => {
	it('共享 mock 实例互相隔离，取消不写入且查询失败仅一次', async () => {
		const first = createAccountService()
		const second = createAccountService()
		const signal = new AbortController().signal
		const query = { filter: { name: '' }, current: 1, pageSize: 10 }
		const initial = await first.request.list(query, signal)
		expect(initial.data).toHaveLength(10)
		expect(initial.total).toBe(12)
		await first.request.removeMany(initial.data.slice(0, 2), signal)
		expect((await first.request.list(query, signal)).total).toBe(10)
		expect((await second.request.list(query, signal)).total).toBe(12)
		const controller = new AbortController()
		const pending = second.request.create({ name: '取消', email: 'cancel@example.com' }, controller.signal)
		controller.abort(new Error('已取消'))
		await expect(pending).rejects.toThrow('已取消')
		await expect(
			second.request.create({ name: '取消', email: 'cancel@example.com' }, controller.signal)
		).rejects.toThrow('已取消')
		expect((await second.request.list(query, signal)).total).toBe(12)
		second.failNextQuery()
		await expect(second.request.list(query, signal)).rejects.toThrow('模拟查询失败')
		expect((await second.request.list(query, signal)).total).toBe(12)
	})
	it('十条分页、查询失败重试、批量删除可用，重新挂载恢复独立种子数据', async () => {
		const { container, unmount } = render(<Basic />)
		await screen.findByRole('cell', { name: '示例用户10' })
		expect(container.querySelectorAll('tr[data-row-key]')).toHaveLength(10)
		fireEvent.click(screen.getByTitle('2').querySelector('a') as Element)
		await screen.findByRole('cell', { name: '示例用户12' })
		expect(container.querySelectorAll('tr[data-row-key]')).toHaveLength(2)
		fireEvent.click(screen.getByTitle('1').querySelector('a') as Element)
		await screen.findByRole('cell', { name: '示例用户10' })
		fireEvent.click(screen.getByRole('button', { name: /模拟查询失败/ }))
		await screen.findByText('模拟查询失败，请重试')
		fireEvent.click(screen.getByRole('button', { name: /重试查询/ }))
		await waitFor(() => expect(screen.queryByText('模拟查询失败，请重试')).toBeNull())
		// 同页刷新保留旧行，需等待请求完成后再选择，避免回包清空选择。
		await waitFor(() =>
			expect(screen.getByRole('button', { name: /刷\s*新/ }).classList.contains('ant-btn-loading')).toBe(false)
		)
		fireEvent.click(screen.getAllByRole('checkbox')[1])
		fireEvent.click(screen.getAllByRole('checkbox')[2])
		fireEvent.click(screen.getByRole('button', { name: /批量删除/ }))
		await screen.findByText('确认删除选中的 2 项？')
		fireEvent.click(screen.getByRole('button', { name: /确\s*认/ }))
		await waitFor(() => expect(screen.queryByRole('cell', { name: '示例用户1' })).toBeNull())
		await screen.findByRole('cell', { name: '示例用户12' })
		expect(screen.getByText('已选择 0 项')).toBeTruthy()
		unmount()
		render(<Basic />)
		await screen.findByRole('cell', { name: '示例用户1' })
	})

	it('文档只需要 CrudPage + config，不要求页面调用 Hook 或连接底层状态', () => {
		const source = Basic.parameters.docs.source
		expect(source.type).toBe('code')
		expect(source.code).toContain("import { CrudPage } from 'antd-crud-kit'")
		expect(source.code).toContain('<CrudPage config={config} />')
		expect(source.code).toContain('request: {')
		expect(source.code).toContain('toValues: record =>')
		expect(source.code).not.toMatch(/useCrud\s*[(<]|useModel|namespace|pagination=|confirmLoading=/)
	})
})
