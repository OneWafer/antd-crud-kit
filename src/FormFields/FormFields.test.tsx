import { composeStories } from '@storybook/react-vite'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Form, Input, Switch } from 'antd'
import { describe, expect, it, vi } from 'vitest'
import { FormFields } from '../index'
import * as stories from './FormFields.stories'

const { Basic: GroupedForm } = composeStories(stories)

const DirectInput = ({
	value = '',
	onChange,
	id
}: {
	value?: string
	onChange?: (value: string) => void
	id?: string
}) => <Input id={id} value={value} onChange={event => onChange?.(event.target.value)} placeholder='直接组件' />

describe('FormFields 独立字段组', () => {
	it('分组示例联合校验与提交，密码脱敏，文档保留可复制的静态用法', async () => {
		const { container } = render(<GroupedForm />)
		expect(container.querySelectorAll('form')).toHaveLength(1)
		fireEvent.click(screen.getByRole('button', { name: '提交全部字段' }))
		await screen.findByText('请输入昵称')
		await screen.findByText('请输入或生成密码')
		fireEvent.change(screen.getByRole('textbox', { name: '昵称' }), { target: { value: '分组用户' } })
		fireEvent.click(screen.getByRole('button', { name: /生\s*成/ }))
		const password = (screen.getByLabelText('密码') as HTMLInputElement).value
		expect(password).toHaveLength(12)
		expect(screen.queryByRole('region', { name: '提交结果' })).toBeNull()
		fireEvent.click(screen.getByRole('button', { name: '提交全部字段' }))
		const result = await screen.findByRole('region', { name: '提交结果' })
		expect(JSON.parse(result.textContent ?? '')).toEqual({
			nickname: '分组用户',
			enabled: true,
			password: '已填写（不展示密码）'
		})
		expect(result.textContent).not.toContain(password)
		const code: string = GroupedForm.parameters.docs.source.code
		expect(code).toContain("import { FormFields } from 'antd-crud-kit'")
		expect(code).toContain("display='flex'")
		expect(code).toContain('widget: Input')
		expect(code).toContain("widget: 'PasswordInput'")
		expect(code).not.toMatch(/__INTERNAL__|getInternalHooks|form=\{\{|\.\.\.args|@storybook/)
	})
	it('多个字段组共享外层 Form，保留联动、初始值、标签宽度和校验，不生成嵌套 form', async () => {
		const onFinish = vi.fn()
		const { container } = render(
			<Form
				labelCol={{ flex: '90px' }}
				initialValues={{ enabled: false, profile: { name: '原名' } }}
				onFinish={onFinish}
			>
				<FormFields fields={[{ name: 'enabled', label: '启用', widget: Switch }]} />
				<FormFields
					display='flex'
					className='extra-fields'
					style={{ maxWidth: 600 }}
					fields={[
						{
							name: ['profile', 'name'],
							label: '姓名',
							widget: DirectInput,
							condition: { key: 'enabled', callback: value => value === true },
							rules: [{ required: true, message: '姓名必填' }]
						}
					]}
				/>
				<button type='submit'>提交分组</button>
			</Form>
		)
		expect(container.querySelectorAll('form')).toHaveLength(1)
		expect(container.querySelectorAll('.crud-kit-form-fields')).toHaveLength(2)
		expect(container.querySelector('.extra-fields.crud-kit-form-fields-flex')).not.toBeNull()
		expect((container.querySelector('.extra-fields') as HTMLElement).style.maxWidth).toBe('600px')
		expect(screen.queryByRole('textbox', { name: '姓名' })).toBeNull()
		fireEvent.click(screen.getByRole('switch', { name: '启用' }))
		const input = await screen.findByRole('textbox', { name: '姓名' })
		expect((input as HTMLInputElement).value).toBe('原名')
		expect((container.querySelector('.ant-form-item-label') as HTMLElement).style.flex).toBe('0 0 90px')
		fireEvent.change(input, { target: { value: '' } })
		fireEvent.click(screen.getByRole('button', { name: '提交分组' }))
		await screen.findByText('姓名必填')
		expect(onFinish).not.toHaveBeenCalled()
		fireEvent.change(input, { target: { value: '新名' } })
		fireEvent.click(screen.getByRole('button', { name: '提交分组' }))
		await waitFor(() => expect(onFinish).toHaveBeenCalledWith({ enabled: true, profile: { name: '新名' } }))
	})

	it('可置于 Form.List 内，新增行仍使用外层表单提交', async () => {
		const onFinish = vi.fn()
		render(
			<Form initialValues={{ members: [{ name: '成员一' }] }} onFinish={onFinish}>
				<Form.List name='members'>
					{(rows, { add }) => (
						<>
							{rows.map(row => (
								<FormFields
									key={row.key}
									columns={1}
									fields={[{ name: [row.name, 'name'], label: `成员${row.name + 1}`, widget: 'Input' }]}
								/>
							))}
							<button type='button' onClick={() => add()}>
								添加成员
							</button>
						</>
					)}
				</Form.List>
				<button type='submit'>提交成员</button>
			</Form>
		)
		fireEvent.click(screen.getByRole('button', { name: '添加成员' }))
		fireEvent.change(await screen.findByRole('textbox', { name: '成员2' }), { target: { value: '成员二' } })
		fireEvent.click(screen.getByRole('button', { name: '提交成员' }))
		await waitFor(() => expect(onFinish).toHaveBeenCalledWith({ members: [{ name: '成员一' }, { name: '成员二' }] }))
	})
})
