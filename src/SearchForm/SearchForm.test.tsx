import { composeStories } from '@storybook/react-vite'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { SearchFormProps } from '../index'
import { SearchForm } from '../index'
import * as stories from './SearchForm.stories'

const { Basic: QueryBar } = composeStories(stories)

const fields: SearchFormProps['fields'] = [
	{ name: 'keyword', label: '关键词', widget: 'Input' },
	{ name: 'status', label: '状态', widget: 'Input' },
	{ name: 'owner', label: '负责人', widget: 'Input' },
	{ name: 'source', label: '来源', widget: 'Input' }
]

describe('SearchForm 查询栏', () => {
	it('折叠条件保持注册，初始值、填写后收起与重置都参与搜索', async () => {
		const onSearch = vi.fn()
		render(<SearchForm fields={fields} initialValues={{ source: '初始来源' }} onSearch={onSearch} />)
		fireEvent.click(screen.getByRole('button', { name: /搜\s*索/ }))
		await waitFor(() => expect(onSearch).toHaveBeenLastCalledWith({ source: '初始来源' }))
		fireEvent.click(screen.getByRole('button', { name: /展\s*开/ }))
		fireEvent.change(screen.getByLabelText('来源'), { target: { value: '手动来源' } })
		fireEvent.click(screen.getByRole('button', { name: /收\s*起/ }))
		fireEvent.click(screen.getByRole('button', { name: /搜\s*索/ }))
		await waitFor(() => expect(onSearch).toHaveBeenLastCalledWith({ source: '手动来源' }))
		fireEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
		fireEvent.click(screen.getByRole('button', { name: /搜\s*索/ }))
		await waitFor(() => expect(onSearch).toHaveBeenLastCalledWith({ source: '初始来源' }))
	})

	it('折叠字段校验失败自动展开，保留失败回调与业务显隐', async () => {
		const onSearch = vi.fn()
		const onFinishFailed = vi.fn()
		render(
			<SearchForm
				fields={[
					...fields.slice(0, 3),
					{ ...fields[3], rules: [{ required: true, message: '来源必填' }] },
					{ name: 'hidden', label: '业务隐藏', widget: 'Input', hidden: true },
					{ name: 'removed', widget: 'Input', visible: false },
					{ name: 'conditional', widget: 'Input', condition: { key: 'keyword', callback: value => value === '启用' } }
				]}
				initialValues={{ hidden: '仍注册', removed: '不提交', conditional: '不提交' }}
				onSearch={onSearch}
				onFinishFailed={onFinishFailed}
			/>
		)
		fireEvent.click(screen.getByRole('button', { name: /搜\s*索/ }))
		await screen.findByText('来源必填')
		await waitFor(() => expect(screen.getByLabelText('来源').closest('.ant-form-item-hidden')).toBeNull())
		expect(onFinishFailed).toHaveBeenCalledOnce()
		expect(onSearch).not.toHaveBeenCalled()
		expect(screen.getByLabelText('业务隐藏').closest('.ant-form-item-hidden')).not.toBeNull()
		fireEvent.change(screen.getByLabelText('来源'), { target: { value: '修正来源' } })
		fireEvent.click(screen.getByRole('button', { name: /搜\s*索/ }))
		await waitFor(() => expect(onSearch).toHaveBeenCalledWith({ source: '修正来源', hidden: '仍注册' }))
	})

	it('Flex 不折叠，搜索与重置包含全部字段，切换回 Grid 保留原折叠状态', async () => {
		const onSearch = vi.fn()
		const onReset = vi.fn()
		const props = { fields, onSearch, onReset, initialValues: { source: '初始来源' } }
		const { container, rerender } = render(<SearchForm {...props} />)
		expect(screen.getByLabelText('来源').closest('.ant-form-item-hidden')).not.toBeNull()
		rerender(<SearchForm {...props} display='flex' />)
		expect(container.querySelector('.crud-kit-form-fields-flex')).not.toBeNull()
		expect(screen.queryByRole('button', { name: /展\s*开|收\s*起/ })).toBeNull()
		fireEvent.change(screen.getByRole('textbox', { name: '来源' }), { target: { value: '全部字段可查' } })
		fireEvent.click(screen.getByRole('button', { name: /搜\s*索/ }))
		await waitFor(() => expect(onSearch).toHaveBeenCalledWith({ source: '全部字段可查' }))
		fireEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
		expect((screen.getByRole('textbox', { name: '来源' }) as HTMLInputElement).value).toBe('初始来源')
		expect(onReset).toHaveBeenCalledOnce()
		expect(onSearch).toHaveBeenCalledOnce()
		rerender(<SearchForm {...props} />)
		expect(screen.getByLabelText('来源').closest('.ant-form-item-hidden')).not.toBeNull()
		fireEvent.click(screen.getByRole('button', { name: /展\s*开/ }))
		await screen.findByRole('textbox', { name: '来源' })
		rerender(<SearchForm {...props} display='flex' />)
		rerender(<SearchForm {...props} />)
		expect(screen.getByRole('textbox', { name: '来源' })).not.toBeNull()
	})
	it('搜索提交字段值，重置清空字段并触发 onReset', async () => {
		const onSearch = vi.fn()
		const onReset = vi.fn()
		render(<SearchForm fields={fields} onSearch={onSearch} onReset={onReset} />)
		fireEvent.change(screen.getByRole('textbox', { name: '关键词' }), { target: { value: '示例' } })
		const searchButton = screen.getByRole('button', { name: '搜索' })
		expect(searchButton.textContent).toBe('搜索')
		fireEvent.click(searchButton)
		await waitFor(() => expect(onSearch).toHaveBeenCalledWith({ keyword: '示例' }))

		fireEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
		expect((screen.getByRole('textbox', { name: '关键词' }) as HTMLInputElement).value).toBe('')
		expect(onReset).toHaveBeenCalledTimes(1)
		expect(onSearch).toHaveBeenCalledTimes(1)
	})

	it('字段超出一行时默认折叠，展开/收起切换；不超出则无折叠按钮', async () => {
		render(<SearchForm fields={fields} columns={4} />)
		expect(screen.getByLabelText('来源').closest('.ant-form-item-hidden')).not.toBeNull()
		fireEvent.click(screen.getByRole('button', { name: /展\s*开/ }))
		await screen.findByRole('textbox', { name: '来源' })
		fireEvent.click(screen.getByRole('button', { name: /收\s*起/ }))
		await waitFor(() => expect(screen.queryByRole('textbox', { name: '来源' })).toBeNull())
	})

	it('字段不超出一行时不显示折叠按钮', () => {
		render(<SearchForm fields={fields.slice(0, 3)} columns={4} />)
		expect(screen.queryByRole('button', { name: /展\s*开/ })).toBeNull()
	})

	it('示例展示查询条件，重置后回到空条件', async () => {
		render(<QueryBar />)
		fireEvent.change(screen.getByRole('textbox', { name: '关键词' }), { target: { value: 'demo' } })
		fireEvent.click(screen.getByRole('button', { name: /搜\s*索/ }))
		const result = await screen.findByRole('region', { name: '查询条件' })
		expect(JSON.parse(result.textContent ?? '')).toEqual({ keyword: 'demo' })

		fireEvent.click(screen.getByRole('button', { name: /重\s*置/ }))
		await waitFor(() => expect(JSON.parse(result.textContent ?? '')).toEqual({}))
	})

	it('文档使用完整静态用法源码，不展开运行时表单实例', () => {
		const source = QueryBar.parameters.docs.source
		expect(source.type).toBe('code')
		const code: string = source.code
		expect(code).toContain("import { SearchForm } from 'antd-crud-kit'")
		expect(code).toContain("import 'antd-crud-kit/style.css'")
		expect(code).toContain('Form.useForm<QueryValues>()')
		expect(code).toContain('onSearch={setQuery}')
		for (const field of stories.Basic.args?.fields ?? []) {
			expect(code).toContain(`name: '${field.name}'`)
		}
		expect(code).not.toMatch(/__INTERNAL__|getInternalHooks|form=\{\{|\.\.\.args|@storybook/)
	})
})
