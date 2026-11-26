import { composeStories } from '@storybook/react-vite'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Checkbox, Form, Input } from 'antd'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import type { FormField, SchemaFormProps } from '../index'
import { SchemaForm } from '../index'
import * as stories from './SchemaForm.stories'

const { Basic: BasicForm, Advanced: UserForm } = composeStories(stories)

interface Values {
	name: string
}

function ConditionalForm({
	onModeChange,
	...props
}: Pick<SchemaFormProps, 'onFinish' | 'onValuesChange'> & { onModeChange: () => void }) {
	const [form] = Form.useForm()
	return (
		<SchemaForm
			{...props}
			form={form}
			fields={[
				{
					name: 'mode',
					label: '预警类型',
					widget: 'RadioGroup',
					initialValue: 0,
					widgetProps: {
						options: [
							{ label: '继承', value: 0 },
							{ label: '自定义', value: 1 }
						],
						onChange: onModeChange
					}
				},
				{ name: 'secret', label: '隐藏密码', widget: 'Password', visible: false, rules: [{ required: true }] },
				{
					name: 'details',
					label: '条件内容',
					widget: 'Input',
					condition: { key: 'mode', callback: (value: number) => value === 1 },
					rules: [{ required: true, message: '请填写条件内容' }]
				}
			]}
		>
			<button type='button' onClick={() => form.setFieldsValue({ mode: 1 })}>
				回显自定义
			</button>
			<button type='submit'>提交条件表单</button>
		</SchemaForm>
	)
}

describe('SchemaForm 配置式表单', () => {
	it('基础示例仅展示少量字段，校验成功后提交', async () => {
		render(<BasicForm />)
		fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
		await screen.findByText('请输入昵称')
		expect(screen.queryByRole('region', { name: '提交结果' })).toBeNull()
		fireEvent.change(screen.getByLabelText('昵称'), { target: { value: 'basic' } })
		fireEvent.change(screen.getByLabelText('姓名'), { target: { value: '基础用户' } })
		fireEvent.click(screen.getByRole('button', { name: /保\s*存/ }))
		const result = await screen.findByRole('region', { name: '提交结果' })
		expect(JSON.parse(result.textContent ?? '')).toEqual({ nickname: 'basic', name: '基础用户' })
		for (const field of stories.Basic.args?.fields ?? []) {
			expect(BasicForm.parameters.docs.source.code).toContain(`name: '${field.name}'`)
		}
	})
	it('Flex 直接组件保留绑定、字段宽度、block 与原字符串控件属性类型', async () => {
		const onFinish = vi.fn()
		const fields = [
			{
				name: 'name',
				label: '直接输入',
				widget: Input,
				style: { width: 320 },
				widgetProps: { placeholder: '直接传组件' }
			},
			{ name: 'agreed', label: '直接勾选', widget: Checkbox, block: true },
			{
				name: 'alias',
				label: '注册输入',
				widget: 'Input',
				widgetProps: {
					onChange: event => {
						expectTypeOf(event.target.value).toEqualTypeOf<string>()
					}
				}
			}
		] satisfies FormField[]
		// @ts-expect-error 字符串控件继续约束 widgetProps 的属性类型
		const invalid: FormField = { name: 'bad', widget: 'Input', widgetProps: { allowClear: 123 } }
		void invalid
		const { container, rerender } = render(
			<SchemaForm display='flex' fields={fields} onFinish={onFinish}>
				<button type='submit'>提交直接组件</button>
			</SchemaForm>
		)
		expect(container.querySelector('.crud-kit-form-fields-flex')).not.toBeNull()
		expect((container.querySelector('.crud-kit-form-field') as HTMLElement).style.width).toBe('320px')
		expect(container.querySelector('.crud-kit-form-field-block')).not.toBeNull()
		fireEvent.change(screen.getByRole('textbox', { name: '直接输入' }), { target: { value: '组件值' } })
		fireEvent.change(screen.getByRole('textbox', { name: '注册输入' }), { target: { value: '注册值' } })
		fireEvent.click(screen.getByRole('checkbox', { name: '直接勾选' }))
		fireEvent.click(screen.getByRole('button', { name: '提交直接组件' }))
		await waitFor(() => expect(onFinish).toHaveBeenCalledWith({ name: '组件值', agreed: true, alias: '注册值' }))
		rerender(<SchemaForm fields={fields} />)
		expect(container.querySelector('.crud-kit-form-fields-flex')).toBeNull()
		expect((screen.getByRole('textbox', { name: '直接输入' }) as HTMLInputElement).value).toBe('组件值')
	})
	it('透传初始值、样式、校验与提交事件', async () => {
		const onFinish = vi.fn()
		const { container } = render(
			<SchemaForm<Values>
				className='custom-form'
				style={{ maxWidth: 400 }}
				initialValues={{ name: '示例用户' }}
				onFinish={onFinish}
			>
				<Form.Item name='name' label='姓名' rules={[{ required: true, message: '请输入姓名' }]}>
					<Input />
				</Form.Item>
				<button type='submit'>提交</button>
			</SchemaForm>
		)

		expect(container.querySelector('form')?.classList.contains('custom-form')).toBe(true)
		expect(container.querySelector('form')?.style.maxWidth).toBe('400px')
		fireEvent.change(screen.getByRole('textbox', { name: '姓名' }), { target: { value: '' } })
		fireEvent.click(screen.getByRole('button', { name: '提交' }))
		await screen.findByText('请输入姓名')
		expect(onFinish).not.toHaveBeenCalled()

		fireEvent.change(screen.getByRole('textbox', { name: '姓名' }), { target: { value: '新姓名' } })
		fireEvent.click(screen.getByRole('button', { name: '提交' }))
		await waitFor(() => expect(onFinish).toHaveBeenCalledWith({ name: '新姓名' }))
	})

	it('从 fields 生成控件并透传字段校验、事件与样式', async () => {
		const onFinish = vi.fn()
		const onChange = vi.fn()
		const { container } = render(
			<SchemaForm<Values>
				columns={3}
				columnGap={20}
				fields={[
					{
						name: 'name',
						label: '配置姓名',
						widget: 'Input',
						widgetProps: { placeholder: '请输入', onChange },
						initialValue: '初始名',
						rules: [{ required: true, message: '姓名必填' }],
						span: 2,
						style: { maxWidth: 300 },
						className: 'my-field'
					}
				]}
				onFinish={onFinish}
			>
				<button type='submit'>提交配置</button>
			</SchemaForm>
		)
		const input = screen.getByRole('textbox', { name: '配置姓名' }) as HTMLInputElement
		expect(input.value).toBe('初始名')
		expect(input.placeholder).toBe('请输入')
		expect(container.querySelector('.crud-kit-form-fields')?.getAttribute('style')).toContain('--crud-kit-columns: 3')
		expect((container.querySelector('.my-field') as HTMLElement).style.getPropertyValue('--crud-kit-field-span')).toBe(
			'2'
		)
		expect((container.querySelector('.my-field') as HTMLElement).style.maxWidth).toBe('300px')

		fireEvent.change(input, { target: { value: '' } })
		fireEvent.click(screen.getByRole('button', { name: '提交配置' }))
		await screen.findByText('姓名必填')
		expect(onFinish).not.toHaveBeenCalled()
		fireEvent.change(input, { target: { value: '新值' } })
		fireEvent.click(screen.getByRole('button', { name: '提交配置' }))
		await waitFor(() => expect(onFinish).toHaveBeenCalledWith({ name: '新值' }))
		expect(onChange).toHaveBeenCalled()
	})

	it('visible=false 不渲染；条件字段显隐与校验随表单回显更新', async () => {
		const onFinish = vi.fn()
		const onModeChange = vi.fn()
		const onValuesChange = vi.fn()
		render(<ConditionalForm onFinish={onFinish} onValuesChange={onValuesChange} onModeChange={onModeChange} />)
		expect(screen.queryByLabelText('隐藏密码')).toBeNull()
		expect(screen.queryByRole('textbox', { name: '条件内容' })).toBeNull()
		fireEvent.click(screen.getByRole('button', { name: '提交条件表单' }))
		await waitFor(() => expect(onFinish).toHaveBeenCalledWith({ mode: 0 }))

		fireEvent.click(screen.getByRole('button', { name: '回显自定义' }))
		await screen.findByRole('textbox', { name: '条件内容' })
		expect(onModeChange).not.toHaveBeenCalled()
		expect(onValuesChange).not.toHaveBeenCalled()
		onFinish.mockClear()
		fireEvent.click(screen.getByRole('button', { name: '提交条件表单' }))
		await screen.findByText('请填写条件内容')
		expect(onFinish).not.toHaveBeenCalled()
		fireEvent.change(screen.getByRole('textbox', { name: '条件内容' }), { target: { value: '保留输入' } })
		fireEvent.click(screen.getByRole('radio', { name: '继承' }))
		expect(onModeChange).toHaveBeenCalled()
		await waitFor(() => expect(screen.queryByRole('textbox', { name: '条件内容' })).toBeNull())
		fireEvent.click(screen.getByRole('button', { name: '提交条件表单' }))
		await waitFor(() => expect(onFinish).toHaveBeenCalled())
		fireEvent.click(screen.getByRole('radio', { name: '自定义' }))
		expect(((await screen.findByRole('textbox', { name: '条件内容' })) as HTMLInputElement).value).toBe('保留输入')
	})

	it('Switch/Checkbox 自动绑定 checked，并保留 0/1 转换与 group 数组值', async () => {
		const onFinish = vi.fn()
		render(
			<SchemaForm
				fields={[
					{ name: 'enabled', label: '布尔状态', widget: 'Switch', initialValue: true },
					{
						name: 'status',
						label: '数字状态',
						widget: 'Switch',
						initialValue: 0,
						getValueProps: value => ({ checked: value === 1 }),
						normalize: value => (value ? 1 : 0)
					},
					{ name: 'agreement', label: '同意协议', widget: 'Checkbox', initialValue: false },
					{
						name: 'notifications',
						label: '通知方式',
						widget: 'CheckboxGroup',
						initialValue: [],
						widgetProps: { options: [{ label: '短信', value: 'sms' }] }
					}
				]}
				onFinish={onFinish}
			>
				<button type='submit'>提交状态</button>
			</SchemaForm>
		)
		expect(screen.getByRole('switch', { name: '布尔状态' }).getAttribute('aria-checked')).toBe('true')
		fireEvent.click(screen.getByRole('switch', { name: '布尔状态' }))
		fireEvent.click(screen.getByRole('switch', { name: '数字状态' }))
		fireEvent.click(screen.getByRole('checkbox', { name: '同意协议' }))
		fireEvent.click(screen.getByRole('checkbox', { name: '短信' }))
		fireEvent.click(screen.getByRole('button', { name: '提交状态' }))
		await waitFor(() =>
			expect(onFinish).toHaveBeenCalledWith({ enabled: false, status: 1, agreement: true, notifications: ['sms'] })
		)
	})

	it('自定义控件与嵌套字段、嵌套条件、block 配置正常工作', async () => {
		const widgets = { PasswordInput: Input.Password }
		const onFinish = vi.fn()
		const { container } = render(
			<SchemaForm
				widgets={widgets}
				initialValues={{ profile: { password: 'test-only', role: 'operator' } }}
				fields={[
					{
						name: ['profile', 'password'],
						label: '自定义密码',
						widget: 'PasswordInput',
						widgetProps: { placeholder: '注入控件' },
						block: true,
						condition: { key: ['profile', 'role'], callback: value => value === 'operator' }
					}
				]}
				onFinish={onFinish}
			>
				<button type='submit'>提交嵌套</button>
			</SchemaForm>
		)
		expect((screen.getByLabelText('自定义密码') as HTMLInputElement).value).toBe('test-only')
		expect(container.querySelector('.crud-kit-form-field-block')).not.toBeNull()
		fireEvent.change(screen.getByLabelText('自定义密码'), { target: { value: 'sample-only' } })
		fireEvent.click(screen.getByRole('button', { name: '提交嵌套' }))
		// antd 提交已注册字段，作为条件读取的初始值不会自动进入提交结果
		await waitFor(() => expect(onFinish).toHaveBeenCalledWith({ profile: { password: 'sample-only' } }))
	})

	it('文档使用完整静态用法源码，不展开运行时表单实例', () => {
		const source = UserForm.parameters.docs.source
		expect(source.type).toBe('code')
		expect(source.language).toBe('tsx')
		const code: string = source.code
		expect(code).toContain("import { SchemaForm } from 'antd-crud-kit'")
		expect(code).toContain("import 'antd-crud-kit/style.css'")
		expect(code).toContain('Form.useForm<UserValues>()')
		expect(code).toContain('form={form}')
		expect(code).toContain('fields={editFields(')
		expect(code).toContain("widget: 'PasswordInput'")
		expect(code).not.toContain('CustomPassword')
		for (const field of stories.Advanced.args?.fields ?? []) {
			expect(code).toContain(`name: '${field.name}'`)
		}
		expect(code).not.toMatch(/__INTERNAL__|getInternalHooks|form=\{\{|\.\.\.args|@storybook/)
	})

	it('配置式示例支持 Select fieldNames、企业必填、摘要联动与提交脱敏', async () => {
		render(<UserForm />)
		expect(screen.queryByRole('combobox', { name: '企业名称' })).toBeNull()
		fireEvent.mouseDown(screen.getByRole('combobox', { name: '账号类型' }))
		fireEvent.click(await screen.findByText('企业用户'))
		const company = await screen.findByRole('combobox', { name: '企业名称' })
		fireEvent.click(screen.getByRole('button', { name: '提交配置表单' }))
		await screen.findByText('请选择企业')
		expect(screen.queryByRole('region', { name: '提交结果' })).toBeNull()

		fireEvent.mouseDown(company)
		fireEvent.click(await screen.findByText('示例企业'))
		fireEvent.click(screen.getByRole('button', { name: /生\s*成/ }))
		expect((screen.getByLabelText('密码') as HTMLInputElement).value).toHaveLength(12)
		expect(screen.queryByRole('region', { name: '提交结果' })).toBeNull()
		fireEvent.change(screen.getByLabelText('密码'), { target: { value: 'SchemaOnly-123' } })
		fireEvent.click(screen.getByRole('radio', { name: '自定义' }))
		expect(((await screen.findByRole('checkbox', { name: '周一' })) as HTMLInputElement).checked).toBe(true)
		fireEvent.click(screen.getByRole('checkbox', { name: '短信' }))
		fireEvent.click(screen.getByRole('switch', { name: '启用状态' }))
		fireEvent.click(screen.getByRole('button', { name: '提交配置表单' }))
		const result = await screen.findByRole('region', { name: '提交结果' })
		expect(JSON.parse(result.textContent ?? '')).toMatchObject({
			account_type: 'company',
			company_name: '示例企业',
			password: '已填写（不展示密码）',
			notify: ['sms'],
			digest_mode: 'custom',
			digest_days: ['mon'],
			enabled: 1
		})
		expect(result.textContent).not.toContain('SchemaOnly-123')
	})

	it('拒绝错误控件名以及无效布局配置', () => {
		const invalidFields = [{ name: 'bad', widget: 'toString' }] as unknown as FormField[]
		expect(() => render(<SchemaForm fields={invalidFields} />)).toThrow('未注册控件')
		for (const props of [{ columns: 0 }, { columnGap: -1 }] satisfies SchemaFormProps[]) {
			expect(() => render(<SchemaForm {...props} />)).toThrow(RangeError)
		}
		expect(() => render(<SchemaForm fields={[{ name: 'bad', widget: 'Input', span: 0 }]} />)).toThrow('span')
	})

	it('horizontal 默认按最宽 label 统一宽度，labelWidth 与 vertical 可退出', () => {
		const fields: FormField[] = [
			{ name: 'a', label: '昵称', widget: 'Input' },
			{ name: 'b', label: '账号类型', widget: 'Input' }
		]
		const { container, rerender } = render(<SchemaForm fields={fields} />)
		const flexOf = () =>
			[...container.querySelectorAll('.ant-form-item-label')].map(el => (el as HTMLElement).style.flex)
		expect(flexOf()).toEqual(['0 0 calc(4em + 20px)', '0 0 calc(4em + 20px)'])

		rerender(<SchemaForm fields={fields} labelWidth={90} />)
		expect(flexOf()).toEqual(['0 0 90px', '0 0 90px'])

		rerender(<SchemaForm fields={fields} layout='vertical' />)
		expect(flexOf()).toEqual(['', ''])
	})
})
